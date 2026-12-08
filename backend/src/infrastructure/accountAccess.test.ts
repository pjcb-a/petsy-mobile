import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../app.js";
import type { BackendConfig } from "./config.js";

const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("assigned roles, unresolved accounts, Admin, and pending providers stay isolated", async () => {
  const accounts: Record<string, { role: string | null; restricted?: boolean; eligible?: boolean;
    publicEligible?: boolean; bookable?: boolean }> = {
    owner: { role: "pet_owner" },
    sitter: { role: "pet_sitter", eligible: true },
    pending: { role: "pet_sitter", eligible: false },
    organization: { role: "pet_sitter", eligible: true, publicEligible: false, bookable: false },
    business: { role: "pet_business_owner", eligible: true },
    admin: { role: "admin" },
    unresolved: { role: null, restricted: true },
  };
  const pool = { query: async (sql: string, values: unknown[] = []) => {
    const account = accounts[values[0] as string];
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: account ? [{ active_role: account.role,
        migration_resolution_required: account.restricted ?? false }] : [] };
    if (sql.includes("select public.petsy_provider_workspace_eligible"))
      return { rows: [{ eligible: account?.eligible ?? false }] };
    if (sql.includes("select public.petsy_provider_public_eligible"))
      return { rows: [{ eligible: account?.bookable ?? account?.eligible ?? false }] };
    if (sql.includes("select public.petsy_provider_listing_eligible"))
      return { rows: [{ eligible: account?.publicEligible ?? account?.eligible ?? false }] };
    if (sql.includes("from public.petsy_sitter_profiles") || sql.includes("from public.petsy_businesses"))
      return { rows: [] };
    return { rows: [] };
  } } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: accounts[token] ? { id: token } : null },
    error: accounts[token] ? null : new Error("Invalid token"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = (path: string, token?: string) => fetch(`${base}/v1${path}`,
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  try {
    assert.equal((await get("/sitters")).status, 200);
    assert.equal((await get("/me/owner")).status, 401);
    assert.equal((await get("/me/owner", "owner")).status, 200);
    assert.equal((await get("/me/owner", "sitter")).status, 403);
    assert.equal((await get("/me/sitter", "owner")).status, 403);
    assert.equal((await get("/me/sitter", "pending")).status, 200);
    assert.equal((await get("/me/sitter/availability", "pending")).status, 403);
    assert.equal((await get("/bookings", "pending")).status, 403);
    const quotePath = "/bookings/10000000-0000-4000-8000-000000000001/quotes";
    assert.equal((await get(quotePath, "pending")).status, 403);
    assert.equal((await get(quotePath, "business")).status, 403);
    assert.equal((await get(quotePath, "owner")).status, 404);
    assert.equal((await get("/me/sitter/catalog", "organization")).status, 200);
    assert.equal((await get("/bookings", "organization")).status, 200);
    assert.equal((await get("/me/sitter/availability", "organization")).status, 200);
    const organizationMe = await get("/me", "organization").then((response) => response.json()) as {
      providerOperational: boolean; providerPublicEligible: boolean };
    assert.equal(organizationMe.providerOperational, true);
    assert.equal(organizationMe.providerPublicEligible, false);
    assert.equal((await get("/admin/status", "owner")).status, 403);
    assert.equal((await get("/admin/status", "admin")).status, 200);
    assert.deepEqual(await (await get("/me", "unresolved")).json(), {
      accountId: "unresolved", role: null, restricted: true, providerOperational: false,
      providerPublicEligible: false,
      providerClassification: null,
    });
    assert.equal((await get("/me/owner", "unresolved")).status, 403);
    assert.equal((await get("/sitters", "unresolved")).status, 200);
    const switchRole = await fetch(`${base}/v1/me/role`, {
      method: "PUT", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin" }),
    });
    assert.equal(switchRole.status, 403);
    assert.equal((await get("/me", "owner").then((response) => response.json()) as { role: string }).role, "pet_owner");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
