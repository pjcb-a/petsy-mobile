import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createPool } from "../infrastructure/db.js";

const settings = z.object({
  DATABASE_URL: z.url(),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD: z.string().min(12),
}).parse(process.env);

const supabase = createClient(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const databaseUrl = new URL(settings.DATABASE_URL);
const directRef = /^db\.([a-z0-9]+)\.supabase\.co$/.exec(databaseUrl.hostname)?.[1];
const poolerRef = /^postgres\.([a-z0-9]+)$/.exec(decodeURIComponent(databaseUrl.username))?.[1];
const databaseRef = directRef ?? poolerRef;
if (databaseRef && new URL(settings.SUPABASE_URL).hostname !== `${databaseRef}.supabase.co`)
  throw new Error("Supabase Auth URL and database URL target different projects");
const pool = createPool(settings.DATABASE_URL);

try {
  async function verifyOrRepairAdmin(accountId: string) {
    // Supabase Auth may apply app_metadata after the INSERT trigger has already
    // created a default Pet Owner row. Repair only a never-used provisioning row.
    const result = await pool.query<{ active_role: string }>(
      `update public.petsy_accounts a set active_role = 'admin', updated_at = now()
         from auth.users u
        where a.id = u.id and u.id = $1
          and u.raw_app_meta_data->>'petsy_account_role' = 'admin'
          and a.active_role = 'pet_owner'
          and a.migration_resolution_required = false
          and a.legacy_active_role is null
          and u.last_sign_in_at is null
          and not exists (select 1 from public.petsy_owner_profiles p where p.account_id = u.id)
          and not exists (select 1 from public.petsy_sitter_profiles p where p.account_id = u.id)
          and not exists (select 1 from public.petsy_businesses b where b.account_id = u.id)
          and not exists (select 1 from public.petsy_bookings b where b.owner_id = u.id)
          and not exists (select 1 from public.petsy_provider_price_estimates e where e.owner_id = u.id)
          and not exists (select 1 from public.petsy_provider_applications p where p.applicant_id = u.id)
          and not exists (select 1 from public.petsy_notifications n where n.recipient_id = u.id)
        returning a.active_role`,
      [accountId],
    );
    if (result.rows.length) return;
    const account = await pool.query<{ active_role: string; migration_resolution_required: boolean }>(
      `select a.active_role, a.migration_resolution_required
         from public.petsy_accounts a join auth.users u on u.id = a.id
        where a.id = $1 and u.raw_app_meta_data->>'petsy_account_role' = 'admin'`,
      [accountId],
    );
    if (account.rows[0]?.active_role !== "admin" || account.rows[0]?.migration_resolution_required !== false)
      throw new Error("Admin account needs authorized role review; no existing profiles or records were changed");
  }

  const existing = await pool.query<{ id: string; provisioned_role: string | null }>(
    `select u.id, u.raw_app_meta_data->>'petsy_account_role' as provisioned_role
       from auth.users u
      where lower(u.email) = lower($1)
      limit 2`,
    [settings.ADMIN_EMAIL],
  );
  if (existing.rows.length) {
    if (existing.rows.length !== 1 || existing.rows[0].provisioned_role !== "admin")
      throw new Error("Existing Auth identity needs authorized account-role review; no changes were made");
    await verifyOrRepairAdmin(existing.rows[0].id);
    console.log("Existing Admin account verified; its password was not changed");
  } else {
    const trigger = await pool.query<{ enabled: boolean }>(
      `select exists (select 1 from pg_trigger
        where tgrelid = 'auth.users'::regclass
          and tgname = 'petsy_create_account_for_auth_user'
          and tgenabled in ('O', 'A')) as enabled`,
    );
    if (!trigger.rows[0]?.enabled)
      throw new Error("Petsy Auth account trigger is missing or disabled; apply the V2 migration before provisioning");

    const { data, error } = await supabase.auth.admin.createUser({
      email: settings.ADMIN_EMAIL,
      password: settings.ADMIN_PASSWORD,
      email_confirm: true,
      app_metadata: { petsy_account_role: "admin" },
    });
    if (error || !data.user) throw new Error(error?.message ?? "Admin provisioning failed");
    await verifyOrRepairAdmin(data.user.id);
    console.log(`Provisioned Admin account ${data.user.id}`);
  }
} finally {
  await pool.end();
}
