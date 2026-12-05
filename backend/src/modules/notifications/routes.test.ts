import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";

const sitterId = "b22576f1-0371-45a8-865e-829ee990174e";
const ownerId = "c33576f1-0371-45a8-865e-829ee990174e";
const businessId = "f66576f1-0371-45a8-865e-829ee990174e";
const notificationId = "d44576f1-0371-45a8-865e-829ee990174e";
const bookingId = "e55576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("notification counts and reads stay within the verified account and active role", async () => {
  const calls: { sql: string; values?: unknown[] }[] = [];
  let readAt: Date | null = null;
  let inquiryReadAt: Date | null = null;
  let sitterRole = "pet_sitter";
  const notification = {
    id: notificationId, kind: "booking_requested", reference_id: bookingId,
    created_at: new Date("2026-11-22T08:00:00Z"), read_at: readAt,
  };
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      if (sql.includes("select active_role"))
        return { rows: [{ active_role: values?.[0] === sitterId ? sitterRole : values?.[0] === businessId ? "pet_business_owner" : "pet_owner",
          migration_resolution_required: false }] };
      if (sql.includes("select id, kind, reference_id"))
        return { rows: values?.[0] === sitterId && values?.[1] === "pet_sitter" ? [{ ...notification, read_at: readAt }]
          : values?.[0] === businessId && values?.[1] === "pet_business_owner"
            ? [{ ...notification, kind: "business_inquiry", read_at: inquiryReadAt }] : [] };
      if (sql.includes("count(*)::text as count from public.petsy_notifications"))
        return { rows: [{ count: values?.[0] === sitterId && values?.[1] === "pet_sitter" && !readAt
          ? "1" : values?.[0] === businessId && !inquiryReadAt ? "1" : "0" }] };
      if (sql.includes("count(*)::text as count from public.petsy_business_inquiries"))
        return { rows: [{ count: values?.[0] === businessId ? "2" : "0" }] };
      if (sql.includes("notification.kind = 'business_inquiry'")) {
        if (values?.[0] === businessId && (values?.[1] as string[]).includes(bookingId))
          inquiryReadAt = new Date("2026-11-22T09:00:00Z");
        return { rows: [] };
      }
      if (sql.includes("set read_at = now()")) {
        if (values?.[0] === sitterId && sitterRole === "pet_sitter") readAt = new Date("2026-11-22T09:00:00Z");
        return { rows: [] };
      }
      if (sql.includes("update public.petsy_notifications")) {
        if (values?.[0] !== notificationId || values?.[1] !== sitterId || sitterRole !== "pet_sitter") return { rows: [] };
        readAt ??= new Date("2026-11-22T09:00:00Z");
        return { rows: [{ ...notification, read_at: readAt }] };
      }
      return { rows: [] };
    },
  } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "sitter" ? { id: sitterId } : token === "owner" ? { id: ownerId } : token === "business" ? { id: businessId } : null },
    error: token === "sitter" || token === "owner" || token === "business" ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = (token: string) => fetch(`${base}/v1/me/notifications`, { headers: { Authorization: `Bearer ${token}` } });
  const read = (token: string) => fetch(`${base}/v1/me/notifications/${notificationId}/read`, {
    method: "PUT", headers: { Authorization: `Bearer ${token}` },
  });
  try {
    assert.equal((await get("invalid")).status, 401);
    const sitter = await get("sitter");
    assert.equal(sitter.status, 200);
    const initial = await sitter.json() as { accountId: string; role: string; unreadCount: number; notifications: { id: string }[] };
    assert.equal(initial.accountId, sitterId);
    assert.equal(initial.role, "pet_sitter");
    assert.equal(initial.unreadCount, 1);
    assert.equal(initial.notifications[0]?.id, notificationId);
    const owner = await get("owner");
    assert.equal((await owner.json() as { unreadCount: number }).unreadCount, 0);
    const business = await get("business");
    const businessCounts = await business.json() as { pendingBusinessCount: number; unreadCount: number };
    assert.equal(businessCounts.pendingBusinessCount, 2);
    assert.equal(businessCounts.unreadCount, 1);
    assert.ok(calls.some(({ sql, values }) => sql.includes("business_owner_id = $1 and handled_at is null") && values?.[0] === businessId));
    const readInquiries = (token: string, inquiryIds: string[]) => fetch(`${base}/v1/me/notifications/business-inquiries/read`, {
      method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ inquiryIds }),
    });
    assert.equal((await readInquiries("business", ["invalid"])).status, 422);
    assert.equal((await readInquiries("owner", [bookingId])).status, 403);
    assert.equal((await readInquiries("sitter", [bookingId])).status, 403);
    assert.equal((await readInquiries("business", [notificationId])).status, 200);
    assert.equal((await get("business").then((response) => response.json()) as { unreadCount: number }).unreadCount, 1);
    const readBusiness = await readInquiries("business", [bookingId]);
    assert.equal(readBusiness.status, 200);
    assert.equal((await readBusiness.json() as { unreadCount: number }).unreadCount, 0);
    const afterBusinessRead = await get("business").then((response) => response.json()) as {
      pendingBusinessCount: number; notifications: { readAt: string | null }[];
    };
    assert.equal(afterBusinessRead.pendingBusinessCount, 2);
    assert.ok(afterBusinessRead.notifications[0]?.readAt);
    assert.equal((await get("sitter").then((response) => response.json()) as { unreadCount: number }).unreadCount, 1);
    assert.ok(calls.some(({ sql, values }) => sql.includes("notification.reference_id = any($2::uuid[])") && values?.[0] === businessId && (values?.[1] as string[]).includes(bookingId)));
    assert.equal((await read("owner")).status, 404);
    assert.equal((await read("sitter")).status, 200);
    assert.equal((await get("sitter").then((response) => response.json()) as { unreadCount: number }).unreadCount, 0);
    readAt = null;
    assert.equal((await fetch(`${base}/v1/me/notifications/read-all`, { method: "PUT", headers: { Authorization: "Bearer owner" } })).status, 200);
    assert.equal((await get("sitter").then((response) => response.json()) as { unreadCount: number }).unreadCount, 1);
    assert.equal((await fetch(`${base}/v1/me/notifications/read-all`, { method: "PUT", headers: { Authorization: "Bearer sitter" } })).status, 200);
    assert.equal((await get("sitter").then((response) => response.json()) as { unreadCount: number }).unreadCount, 0);
    sitterRole = "pet_owner";
    assert.equal((await read("sitter")).status, 404);
    assert.ok(calls.some(({ sql, values }) => sql.includes("notification.recipient_id = $2") && values?.[1] === sitterId));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
