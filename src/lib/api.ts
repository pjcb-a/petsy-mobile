import { backendConfig } from "./backendConfig";
import { getSupabase } from "./supabase";

export async function publicApiRequest<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${backendConfig.apiUrl}${path}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error("Could not reach the Petsy API. Check the server and network address.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
      ? body.error : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return body as T;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) {
    if (!data.session) void supabase.auth.signOut({ scope: "local" });
    throw new Error("Sign in to continue.");
  }
  let response: Response;
  try {
    response = await fetch(`${backendConfig.apiUrl}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${data.session.access_token}`,
        ...init.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the Petsy API. Check the server and network address.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) void supabase.auth.signOut({ scope: "local" });
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return body as T;
}
