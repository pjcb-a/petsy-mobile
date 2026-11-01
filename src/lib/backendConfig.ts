const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? "";
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

const provided = [apiUrl, supabaseUrl, supabaseKey].filter(Boolean).length;

export const isBackendRequested = provided > 0;
export const isBackendConfigured = provided === 3;
export const backendConfigurationError =
  provided > 0 && provided < 3
    ? "Complete all three EXPO_PUBLIC_ backend variables before signing in."
    : null;

export const backendConfig = { apiUrl: apiUrl.replace(/\/$/, ""), supabaseUrl, supabaseKey };

export function deviceStorageKey(base: string, accountId: string | null): string {
  return isBackendRequested ? `${base}/${accountId ?? "signed-out"}` : base;
}
