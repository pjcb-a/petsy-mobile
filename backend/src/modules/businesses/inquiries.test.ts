import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";

const ownerId = "b22576f1-0371-45a8-865e-829ee990174e";
const businessOwnerId = "c33576f1-0371-45a8-865e-829ee990174e";
const businessId = `business-${businessOwnerId}`;
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("business listings do not accept customer inquiries", async () => {
  const writes: unknown[][] = [];
  let handledAt: Date | null = null;
  const emailEvents: string[] = [];
  const row = {
    id: "d44576f1-0371-45a8-865e-829ee990174e",
    business_owner_id: businessOwnerId,
    sender_id: ownerId,
    service_id: "grooming",
    service_name: "Grooming",
    message: "Can you groom my small dog next week?",
    created_at: new Date("2026-11-22T08:00:00Z"),
  };
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      if (sql.includes("from auth.users")) return { rows: [{ email: `${values?.[0]}@example.com` }] };
      if (sql.includes("insert into public.petsy_email_outbox")) { emailEvents.push(values?.[0] as string); return { rows: [] }; }
      if (sql.includes("select active_role")) return { rows: [{ active_role: values?.[0] === ownerId ? "pet_owner" : "pet_business_owner", migration_resolution_required: false }] };
      if (sql.includes("select public.petsy_provider_public_eligible")) return { rows: [{ eligible: true }] };
      if (sql.includes("select name, email from public.petsy_owner_profiles")) return { rows: [{ name: "Nina", email: "nina@example.com" }] };
      if (sql.includes("select name, services from public.petsy_businesses")) return { rows: [{ name: "Paws and Co.", services: [{ id: "grooming", name: "Grooming" }] }] };
      if (sql.includes("insert into public.petsy_business_inquiries")) { writes.push(values ?? []); return { rows: [row] }; }
      if (sql.includes("update public.petsy_business_inquiries inquiry")) {
        if (values?.[0] !== row.id || values?.[1] !== businessOwnerId) return { rows: [] };
        handledAt ??= new Date("2026-11-22T09:00:00Z");
        return { rows: [{ id: row.id, handled_at: handledAt }] };
      }
      if (sql.includes("count(*)::text as count from public.petsy_business_inquiries"))
        return { rows: [{ count: handledAt ? "0" : "1" }] };
      if (sql.includes("from public.petsy_business_inquiries inquiry")) return { rows: [
        { ...row, handled_at: handledAt, ...(sql.includes("sender.name") ? { sender_name: "Nina", sender_email: "nina@example.com" } : { business_name: "Paws and Co." }) },
      ] };
      return { rows: [] };
    },
  } as unknown as pg.Pool;
  (pool as unknown as { connect: () => Promise<unknown> }).connect = async () => ({
    query: pool.query.bind(pool),
    release: () => undefined,
  });
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "owner" ? { id: ownerId } : token === "business" ? { id: businessOwnerId } : null },
    error: token === "owner" || token === "business" ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (token: string, body: unknown, id = businessId) => fetch(`${base}/v1/businesses/${id}/inquiries`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await post("invalid", { serviceId: "grooming", message: "Can you groom my dog?" })).status, 401);
    assert.equal((await post("business", { serviceId: "grooming", message: "Can you groom my dog?" })).status, 403);
    assert.equal((await post("owner", { serviceId: "grooming", message: "Can you groom my small dog next week?" })).status, 410);
    assert.deepEqual(writes, []);
    assert.deepEqual(emailEvents, []);

    assert.equal((await fetch(`${base}/v1/me/business/inquiries`, { headers: { Authorization: "Bearer owner" } })).status, 403);
    assert.equal((await fetch(`${base}/v1/me/owner/inquiries`, { headers: { Authorization: "Bearer business" } })).status, 403);
    const inbox = await fetch(`${base}/v1/me/business/inquiries`, { headers: { Authorization: "Bearer business" } });
    assert.equal(inbox.status, 410);
    const sentList = await fetch(`${base}/v1/me/owner/inquiries`, { headers: { Authorization: "Bearer owner" } });
    assert.equal(sentList.status, 200);
    assert.equal((await sentList.json() as { inquiries: { businessName: string; senderEmail?: string }[] }).inquiries[0].businessName, "Paws and Co.");
    const handle = (token: string) => fetch(`${base}/v1/me/business/inquiries/${row.id}/handled`, {
      method: "PUT", headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal((await handle("owner")).status, 403);
    assert.equal((await handle("business")).status, 410);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
