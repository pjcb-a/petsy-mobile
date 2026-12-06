import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// Run only from a trusted operator environment after migration 0020. This
// creates one sitter identity and one classified, unpublished profile. Admin
// review, verification, partnership, and activation remain separate actions.
const settings = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SITTER_EMAIL: z.email(),
  SITTER_PASSWORD: z.string().min(12),
  SITTER_PROVIDER_TYPE: z.enum(["independent", "organization"]),
}).parse(process.env);

const supabase = createClient(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const { data, error } = await supabase.auth.admin.createUser({
  email: settings.SITTER_EMAIL,
  password: settings.SITTER_PASSWORD,
  email_confirm: false,
  app_metadata: { petsy_account_role: "pet_sitter" },
});
if (error || !data.user) throw new Error(error?.message ?? "Pet Sitter provisioning failed");
const accountId = data.user.id;
const account = await supabase.from("petsy_accounts").select("active_role").eq("id", accountId).single();
if (account.error || account.data.active_role !== "pet_sitter")
  throw new Error(`Auth identity ${accountId} was created, but its Pet Sitter role needs operator review`);

const profile = await supabase.from("petsy_sitter_profiles").insert({
  account_id: accountId, provider_classification: settings.SITTER_PROVIDER_TYPE, profile: {},
});
if (profile.error) throw new Error(`Identity ${accountId} was created; profile setup needs operator review: ${profile.error.message}`);
const application = await supabase.from("petsy_provider_applications").insert({
  applicant_id: accountId, intended_role: "pet_sitter", application_status: "draft",
});
if (application.error) throw new Error(`Identity ${accountId} was created; draft application needs operator review: ${application.error.message}`);
console.log(`Provisioned unpublished ${settings.SITTER_PROVIDER_TYPE} Pet Sitter account ${accountId}. Confirm email and complete Admin review separately.`);
