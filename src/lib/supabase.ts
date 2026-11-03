import "expo-sqlite/localStorage/install";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { backendConfig, isBackendConfigured } from "./backendConfig";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isBackendConfigured) throw new Error("Backend is not configured.");
  if (!client) {
    client = createClient(backendConfig.supabaseUrl, backendConfig.supabaseKey, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
