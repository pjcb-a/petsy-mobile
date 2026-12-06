import { config as loadEnv } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { z } from "zod";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { businessSchema } from "../modules/businesses/schema.js";
import { petSchema } from "../modules/owners/schema.js";
import { organizationSitterSchema } from "../modules/providers/profile.js";
import { sitterSchema } from "../modules/sitters/schema.js";
import { validSitter } from "../testing/sitter-fixture.js";

export const localDemoAccounts = [
  { key: "admin", email: "admin@petsy.local.test", role: "admin", name: "Local Demo Admin" },
  { key: "owner", email: "owner@petsy.local.test", role: "pet_owner", name: "Local Demo Owner" },
  { key: "sitter", email: "sitter@petsy.local.test", role: "pet_sitter", name: "Local Independent Sitter" },
  { key: "petNanny", email: "pet-nanny@petsy.local.test", role: "pet_sitter", name: "Pet Nanny (local mock)" },
  { key: "business", email: "business@petsy.local.test", role: "pet_business_owner", name: "Local Demo Pet Store" },
  { key: "pending", email: "pending@petsy.local.test", role: "pet_business_owner", name: "Local Pending Business" },
] as const;

type DemoKey = typeof localDemoAccounts[number]["key"];

export function assertLocalDemoTargets(apiUrl: string, databaseUrl: string) {
  const api = new URL(apiUrl);
  const database = new URL(databaseUrl);
  const loopback = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (api.protocol !== "http:" || !loopback(api.hostname) || api.port !== "54321" ||
      !["postgres:", "postgresql:"].includes(database.protocol) ||
      !loopback(database.hostname) || database.port !== "54322" ||
      database.pathname !== "/postgres")
    throw new Error("Local demo seeding requires the default local Supabase API (:54321) and PostgreSQL (:54322/postgres); hosted projects are refused.");
}

const settingsSchema = z.object({
  LOCAL_SUPABASE_URL: z.url(),
  LOCAL_DATABASE_URL: z.url(),
  LOCAL_SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  LOCAL_DEMO_PASSWORD: z.string().min(12),
});

const ownerPets = [
  petSchema.parse({ name: "Mochi", petType: "Dog", weightKg: 8.5, gender: "Girl",
    birthday: "", ageRange: "2 years to under 6 years", breed: "Mixed breed",
    temperament: "Friendly", details: "Local test pet only.", careNeeds: "None recorded.", imageUri: null }),
  petSchema.parse({ name: "Bantay", petType: "Dog", weightKg: 28.4, gender: "Boy",
    birthday: "", ageRange: "6 years to under 12 years", breed: "Mixed breed",
    temperament: "Calm", details: "Local test pet only.", careNeeds: "None recorded.", imageUri: null }),
];

const independentProfile = sitterSchema.parse({ ...validSitter,
  name: "Local Independent Sitter", address: "Local test address, Naga City",
  description: "Hypothetical independent sitter profile for local testing only.",
});
const organizationProfile = organizationSitterSchema.parse({
  name: "Pet Nanny (local mock)", address: "Local test address, Bicol",
  description: "Local mock organization account for workspace and status testing only.",
  coverage: "Local demonstration only",
});
const demoBusiness = (name: string) => businessSchema.parse({
  name, description: "Hypothetical pet store for local testing only.",
  address: "Local test address, Naga City", imageUris: [], imagePaths: [], logoPath: null,
  services: [{ id: "local-grooming", name: "Local grooming inquiry",
    description: "Hypothetical service for local testing.", imageUris: [], imagePaths: [] }],
});

async function seedLocalDemo() {
  const localFile = loadEnv({ path: ".env.demo.local" });
  if (localFile.error) throw new Error("Create backend/.env.demo.local from local-demo.env.example before seeding.");
  const settings = settingsSchema.parse(localFile.parsed);
  assertLocalDemoTargets(settings.LOCAL_SUPABASE_URL, settings.LOCAL_DATABASE_URL);
  const auth = createClient(settings.LOCAL_SUPABASE_URL,
    settings.LOCAL_SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  const database = new pg.Client({ connectionString: settings.LOCAL_DATABASE_URL,
    connectionTimeoutMillis: 10_000, ssl: false });
  const created: string[] = [];
  let transactionOpen = false;
  try {
    await database.connect();
    const schema = await database.query<{ ready: boolean }>(`select
      to_regclass('public.petsy_provider_applications') is not null and
      to_regclass('public.petsy_provider_statuses') is not null and
      to_regclass('public.petsy_provider_catalog_versions') is not null and
      to_regclass('public.petsy_provider_price_estimates') is not null and
      to_regprocedure('public.petsy_provider_workspace_eligible(uuid)') is not null as ready`);
    if (!schema.rows[0]?.ready) throw new Error("Apply local Petsy migrations 0001–0025 before seeding.");
    const existing = await database.query<{ email: string }>(
      "select email from auth.users where lower(email) = any($1::text[])",
      [localDemoAccounts.map((account) => account.email)]);
    if (existing.rows.length) throw new Error("Local demo emails already exist. This seed never overwrites accounts; reset the local database before rerunning.");

    const ids = {} as Record<DemoKey, string>;
    for (const account of localDemoAccounts) {
      const metadata = account.role === "admin" || account.role === "pet_sitter"
        ? { app_metadata: { petsy_account_role: account.role } }
        : account.role === "pet_business_owner"
          ? { user_metadata: { full_name: account.name, petsy_registration_kind: account.role } }
          : { user_metadata: { full_name: account.name } };
      const result = await auth.auth.admin.createUser({ email: account.email,
        password: settings.LOCAL_DEMO_PASSWORD, email_confirm: true, ...metadata });
      if (result.error || !result.data.user)
        throw new Error(`Could not create ${account.key} local identity: ${result.error?.message ?? "unknown error"}`);
      ids[account.key] = result.data.user.id;
      created.push(result.data.user.id);
    }

    await database.query("begin");
    transactionOpen = true;
    const roles = await database.query<{ id: string; active_role: string }>(
      "select id, active_role from public.petsy_accounts where id = any($1::uuid[])", [created]);
    if (roles.rows.length !== localDemoAccounts.length || localDemoAccounts.some((account) =>
      roles.rows.find((row) => row.id === ids[account.key])?.active_role !== account.role))
      throw new Error("The local Auth trigger did not assign the expected single account roles.");

    await database.query(`insert into public.petsy_owner_profiles (account_id, name, email, address)
      values ($1, $2, $3, $4)`, [ids.owner, "Local Demo Owner", "owner@petsy.local.test",
      "Local test address, Naga City"]);
    for (const [position, pet] of ownerPets.entries()) await database.query(
      "insert into public.petsy_pets (owner_id, position, profile) values ($1, $2, $3::jsonb)",
      [ids.owner, position, JSON.stringify(pet)]);
    await database.query(`insert into public.petsy_sitter_profiles
      (account_id, provider_classification, profile) values ($1, 'independent', $2::jsonb)`,
    [ids.sitter, JSON.stringify(independentProfile)]);
    await database.query(`insert into public.petsy_sitter_profiles
      (account_id, provider_classification, profile) values ($1, 'organization', $2::jsonb)`,
    [ids.petNanny, JSON.stringify(organizationProfile)]);

    const businesses = { business: demoBusiness("Local Demo Pet Store"),
      pending: demoBusiness("Local Pending Business") };
    for (const key of ["business", "pending"] as const) {
      const business = businesses[key];
      await database.query(`insert into public.petsy_businesses
        (account_id, name, description, address, services, image_paths, logo_path)
        values ($1, $2, $3, $4, $5::jsonb, '[]'::jsonb, null)`,
      [ids[key], business.name, business.description, business.address,
        JSON.stringify(business.services)]);
    }

    async function application(key: "sitter" | "petNanny" | "business" | "pending",
      details: object, options: { approved: boolean; partner?: boolean; launch?: boolean }) {
      const role = key === "business" || key === "pending" ? "pet_business_owner" : "pet_sitter";
      const inserted = await database.query<{ id: string }>(`insert into public.petsy_provider_applications
        (applicant_id, intended_role) values ($1, $2) returning id`, [ids[key], role]);
      const applicationId = inserted.rows[0].id;
      await database.query(`update public.petsy_provider_applications set
        application_status = 'submitted', submitted_information = $2::jsonb,
        submitted_at = now(), updated_at = now() where id = $1`,
      [applicationId, JSON.stringify(details)]);
      if (!options.approved) {
        await database.query("insert into public.petsy_provider_statuses (account_id) values ($1)", [ids[key]]);
        return;
      }
      await database.query(`update public.petsy_provider_applications
        set application_status = 'under_review', updated_at = now() where id = $1`, [applicationId]);
      await database.query(`insert into public.petsy_provider_application_reviews
        (application_id, admin_id, decision, reason) values ($1, $2, 'under_review', null)`,
      [applicationId, ids.admin]);
      await database.query(`update public.petsy_provider_applications
        set application_status = 'approved', updated_at = now() where id = $1`, [applicationId]);
      await database.query(`insert into public.petsy_provider_application_reviews
        (application_id, admin_id, decision, reason) values ($1, $2, 'approved', $3)`,
      [applicationId, ids.admin, "Local demonstration fixture approved by the local seed."]);
      await database.query(`insert into public.petsy_provider_statuses
        (account_id, approved_application_id, onboarding_completed_at, verification_status,
          partnership_status, operational_status, launch_eligible)
        values ($1, $2, now(), 'verified', $3, 'active', $4)`,
      [ids[key], applicationId, options.partner ? "active_partner" : "non_partner",
        options.launch ?? false]);
      const audits: [string, string, string][] = [
        ["verification", "unverified", "pending"],
        ["verification", "pending", "verified"],
        ["operational", "inactive", "active"],
      ];
      if (options.partner) audits.push(["partnership", "non_partner", "active_partner"]);
      if (options.launch) audits.push(["launch", "false", "true"]);
      for (const [kind, previous, next] of audits) await database.query(
        `insert into public.petsy_provider_status_audit
          (account_id, admin_id, status_kind, previous_value, next_value, reason)
          values ($1, $2, $3, $4, $5, $6)`,
        [ids[key], ids.admin, kind, previous, next, "Local demonstration seed only."]);
    }
    await application("sitter", independentProfile, { approved: true, launch: true });
    await application("petNanny", organizationProfile, { approved: true, partner: true });
    await application("business", businesses.business, { approved: true, launch: true });
    await application("pending", businesses.pending, { approved: false });

    const eligibility = await database.query<{ account_id: string; workspace: boolean; listed: boolean }>(
      `select id as account_id, public.petsy_provider_workspace_eligible(id) as workspace,
        public.petsy_provider_public_eligible(id) as listed
       from public.petsy_accounts where id = any($1::uuid[])`,
      [[ids.sitter, ids.petNanny, ids.business, ids.pending]]);
    const expected = { sitter: [true, true], petNanny: [true, false],
      business: [true, true], pending: [false, false] } as const;
    if (Object.entries(expected).some(([key, [workspace, listed]]) => {
      const row = eligibility.rows.find((item) => item.account_id === ids[key as DemoKey]);
      return row?.workspace !== workspace || row.listed !== listed;
    })) throw new Error("Local provider eligibility did not match the fixture plan.");

    await database.query("commit");
    transactionOpen = false;
    console.log("Created local-only Petsy demo accounts. All use LOCAL_DEMO_PASSWORD from backend/.env.demo.local:");
    for (const account of localDemoAccounts) console.log(`${account.role}: ${account.email} (${account.key})`);
    console.log(`Pet Nanny local provider ID for EXPO_PUBLIC_PET_NANNY_PROVIDER_ID: sitter-${ids.petNanny}`);
  } catch (error) {
    if (transactionOpen) await database.query("rollback").catch(() => undefined);
    for (const id of created.reverse()) await auth.auth.admin.deleteUser(id).catch(() => undefined);
    throw error;
  } finally {
    await database.end().catch(() => undefined);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  seedLocalDemo().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Local demo seed failed.");
    process.exitCode = 1;
  });
