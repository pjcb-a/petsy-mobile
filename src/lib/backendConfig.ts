const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? "";
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

const provided = [apiUrl, supabaseUrl, supabaseKey].filter(Boolean).length;

export const isBackendRequested = true;
export const isBackendConfigured = provided === 3;
export const backendConfigurationError =
  provided !== 3
    ? "Configure EXPO_PUBLIC_API_URL, EXPO_PUBLIC_SUPABASE_URL, and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to use Petsy."
    : null;

export const backendConfig = { apiUrl: apiUrl.replace(/\/$/, ""), supabaseUrl, supabaseKey };

export function deviceStorageKey(base: string, accountId: string | null): string {
  return isBackendRequested ? `${base}/${accountId ?? "signed-out"}` : base;
}
