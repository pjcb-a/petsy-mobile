import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const settings = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD: z.string().min(12),
}).parse(process.env);

const supabase = createClient(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const { data, error } = await supabase.auth.admin.createUser({
  email: settings.ADMIN_EMAIL,
  password: settings.ADMIN_PASSWORD,
  email_confirm: true,
  app_metadata: { petsy_account_role: "admin" },
});
if (error || !data.user) throw new Error(error?.message ?? "Admin provisioning failed");

const account = await supabase.from("petsy_accounts").select("active_role").eq("id", data.user.id).single();
if (account.error || account.data.active_role !== "admin")
  throw new Error("Auth user was created, but its Petsy Admin role could not be verified");
console.log(`Provisioned Admin account ${data.user.id}`);
