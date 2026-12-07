import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "./app.js";
import type { BackendConfig } from "./infrastructure/config.js";

const accountId = "b22576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co",
  supabasePublishableKey: "example-publishable-key",
  port: 3001,
  corsOrigins: ["http://localhost:8082"],
};

test("API requires a verified token and writes owner data in one transaction", async () => {
  const queries: string[] = [];
  let connects = 0;
  let schemaReady = true;
  let databaseAvailable = true;
  let savedRole: string | null = "pet_owner";
  let savedPetProfile: Record<string, unknown> | null = null;
  const petWriteOwnerIds: unknown[] = [];
  const savedWeight = () => savedPetProfile?.weightKg;
  const savedSizeCategory = () => savedPetProfile?.sizeCategory;
  const client = {
    query: async (sql: string, values?: unknown[]) => {
      queries.push(sql);
      if (sql.includes("select position, profile from public.petsy_pets"))
        return { rows: savedPetProfile ? [{ position: 0, profile: savedPetProfile }] : [] };
      if (sql.includes("insert into public.petsy_pets")) {
        petWriteOwnerIds.push(values?.[0]);
        savedPetProfile = JSON.parse(values?.[2] as string) as Record<string, unknown>;
      }
      return { rows: [] };
    },
    release: () => undefined,
  };
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      queries.push(sql);
      if (sql.includes("to_regclass")) {
        if (!databaseAvailable) throw new Error("database offline");
        return { rows: [{ ready: schemaReady }] };
      }
      if (sql.includes("select active_role"))
        return { rows: savedRole === null ? [] : [{ active_role: savedRole, migration_resolution_required: false }] };
      return { rows: [] };
    },
    connect: async () => { connects++; return client; },
  } as unknown as pg.Pool;
  const auth = {
    auth: {
      getUser: async (token: string) => token === "valid"
        ? { data: { user: { id: accountId, email: "nina@example.com" } }, error: null }
        : { data: { user: null }, error: new Error("invalid") },
    },
  } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok" });
    assert.ok(queries.some((sql) => sql.includes("petsy_business_inquiries")));
    assert.ok(queries.some((sql) => sql.includes("petsy_notifications")));
    assert.ok(queries.some((sql) => sql.includes("petsy_email_outbox")));
    assert.ok(queries.some((sql) => sql.includes("petsy_booking_schedule_entries")));
    assert.ok(queries.some((sql) => sql.includes("changed_service_ids")));
    schemaReady = false;
    const missingMigration = await fetch(`${base}/health`);
    assert.equal(missingMigration.status, 503);
    assert.deepEqual(await missingMigration.json(), { error: "Database schema incomplete" });
    schemaReady = true;
    databaseAvailable = false;
    const unavailable = await fetch(`${base}/health`);
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { error: "Database unavailable" });
    databaseAvailable = true;
    const healthQueries = queries.length;
    const anonymous = await fetch(`${base}/v1/me`);
    assert.equal(anonymous.status, 401);
    assert.equal(queries.length, healthQueries);

    const invalid = await fetch(`${base}/v1/me`, { headers: { Authorization: "Bearer invalid" } });
    assert.equal(invalid.status, 401);
    assert.equal(queries.length, healthQueries);

    const newAccount = await fetch(`${base}/v1/me`, { headers: { Authorization: "Bearer valid" } });
    assert.equal(newAccount.status, 200);
    assert.deepEqual(await newAccount.json(), { accountId, role: "pet_owner", restricted: false,
      providerOperational: false, providerPublicEligible: false, providerClassification: null });
    assert.equal(queries.filter((sql) => sql.includes("insert into public.petsy_accounts")).length, 0);
    const invalidRole = await fetch(`${base}/v1/me/role`, { method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin" }) });
    assert.equal(invalidRole.status, 403);
    const role = await fetch(`${base}/v1/me/role`, { method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ role: "owner" }) });
    assert.equal(role.status, 403);
    const changedRole = await fetch(`${base}/v1/me/role`, { method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ role: "sitter" }) });
    assert.equal(changedRole.status, 403);
    const businessRole = await fetch(`${base}/v1/me/role`, { method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ role: "pet-business" }) });
    assert.equal(businessRole.status, 403);
    const me = await fetch(`${base}/v1/me`, { headers: { Authorization: "Bearer valid" } });
    assert.deepEqual(await me.json(), { accountId, role: "pet_owner", restricted: false,
      providerOperational: false, providerPublicEligible: false, providerClassification: null });
    const emptyOwner = await fetch(`${base}/v1/me/owner`, { headers: { Authorization: "Bearer valid" } });
    assert.deepEqual(await emptyOwner.json(), { owner: null });

    const incomplete = await fetch(`${base}/v1/me/owner`, {
      method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Nina" }),
    });
    assert.equal(incomplete.status, 422);
    assert.equal(connects, 0);

    const owner = {
      name: "Nina Villanueva", email: "nina@example.com",
      address: "Barangay San Felipe, Naga City", petCount: 1,
      pets: [{ name: "Milo", petType: "Dog", gender: "Boy", birthday: "",
        ageRange: null, breed: "Mixed breed", temperament: "Playful",
        details: "Enjoys short walks.", careNeeds: "", imageUri: null }],
    };
    savedRole = "pet_sitter";
    const wrongRoleOwner = await fetch(`${base}/v1/me/owner`, {
      method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify(owner),
    });
    assert.equal(wrongRoleOwner.status, 403);
    savedRole = "pet_owner";
    const invalidWeight = await fetch(`${base}/v1/me/owner`, {
      method: "PUT", headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ ...owner, pets: [{ ...owner.pets[0], weightKg: 0 }] }),
    });
    assert.equal(invalidWeight.status, 422);
    const otherAccountPhoto = await fetch(`${base}/v1/me/owner`, {
      method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ ...owner, pets: [{ ...owner.pets[0], photoPath: "c33576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg" }] }),
    });
    assert.equal(otherAccountPhoto.status, 422);
    assert.equal(connects, 0);
    const withPhoto = { ...owner, pets: [{ ...owner.pets[0], photoPath: `${accountId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg` }] };
    const spoofedEmail = { ...withPhoto, email: "someone-else@example.com" };
    const saved = await fetch(`${base}/v1/me/owner`, {
      method: "PUT",
      headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify(spoofedEmail),
    });
    assert.equal(saved.status, 200);
    const savedOwner = (await saved.json() as { owner: { email: string; pets: { photoPath?: string }[] } }).owner;
    assert.equal(savedOwner.email, "nina@example.com");
    assert.equal(savedOwner.pets[0].photoPath, withPhoto.pets[0].photoPath);
    const weighted = await fetch(`${base}/v1/me/owner`, {
      method: "PUT", headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ ...withPhoto, pets: [{ ...withPhoto.pets[0], weightKg: 12.5,
        weightUpdatedAt: "2000-01-01T00:00:00.000Z" }] }),
    });
    assert.equal(weighted.status, 200);
    const weightedPet = (await weighted.json() as { owner: { pets: { weightKg: number; weightUpdatedAt: string }[] } }).owner.pets[0];
    assert.equal(weightedPet.weightKg, 12.5);
    assert.notEqual(weightedPet.weightUpdatedAt, "2000-01-01T00:00:00.000Z");
    assert.equal(savedWeight(), 12.5);
    const legacyUpdate = await fetch(`${base}/v1/me/owner`, {
      method: "PUT", headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify(withPhoto),
    });
    assert.equal(legacyUpdate.status, 200);
    const retainedPet = (await legacyUpdate.json() as { owner: { pets: { weightKg: number; weightUpdatedAt: string }[] } }).owner.pets[0];
    assert.equal(retainedPet.weightKg, 12.5);
    assert.equal(retainedPet.weightUpdatedAt, weightedPet.weightUpdatedAt);
    const categorized = await fetch(`${base}/v1/me/owner`, {
      method: "PUT", headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ ...withPhoto, pets: [{ ...withPhoto.pets[0], weightKg: null, sizeCategory: "Medium" }] }),
    });
    assert.equal(categorized.status, 200);
    const categorizedPet = (await categorized.json() as { owner: { pets: { weightKg: number | null; sizeCategory: string }[] } }).owner.pets[0];
    assert.equal(categorizedPet.weightKg, null);
    assert.equal(categorizedPet.sizeCategory, "Medium");
    assert.equal(savedSizeCategory(), "Medium");
    savedRole = "pet_sitter";
    const forbiddenWeight = await fetch(`${base}/v1/me/owner`, {
      method: "PUT", headers: { Authorization: "Bearer valid", "Content-Type": "application/json" },
      body: JSON.stringify({ ...withPhoto, pets: [{ ...withPhoto.pets[0], weightKg: 20 }] }),
    });
    assert.equal(forbiddenWeight.status, 403);
    assert.equal(savedWeight(), null);
    savedRole = "pet_owner";
    assert.equal(connects, 4);
    assert.ok(queries.includes("BEGIN"));
    assert.ok(queries.includes("COMMIT"));
    assert.ok(queries.some((sql) => sql.includes("petsy_pets")));
    assert.ok(queries.some((sql) => sql.includes("on conflict (owner_id, position) do update")));
    assert.deepEqual(petWriteOwnerIds, [accountId, accountId, accountId, accountId]);
    assert.ok(!queries.some((sql) => sql.includes("update public.petsy_bookings")));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
