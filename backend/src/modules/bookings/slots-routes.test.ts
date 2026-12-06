import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";
import { validSitter } from "../../testing/sitter-fixture.js";

const sitterId = "b22576f1-0371-45a8-865e-829ee990174e";
const otherSitterId = "e22576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("slot endpoint batches dates, isolates sitters and hides reservation details", async () => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 14);
  const first = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() + 1);
  const second = date.toISOString().slice(0, 10);
  const profile = { ...validSitter, schedule: { mode: "custom", dates: [first, second], weekdays: [],
    dateRanges: {
      [first]: { start: "09:00", end: "10:00", overnight: false },
      [second]: { start: "09:00", end: "10:00", overnight: false },
    },
  } };
  const otherProfile = { ...validSitter, schedule: { mode: "custom", dates: [first], weekdays: [],
    dateRanges: { [first]: { start: "11:00", end: "12:00", overnight: false } },
  } };
  const queries: { sql: string; values: unknown[] }[] = [];
  const occupied = new Set<string>();
  const reservations: { starts_at: string; ends_at: string; service_name: string; pet_count: number }[] = [];
  const pool = { query: async (sql: string, values: unknown[] = []) => {
    queries.push({ sql, values });
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: [{ active_role: "pet_owner", migration_resolution_required: false }] };
    if (sql.includes("from public.petsy_sitter_profiles") && sql.includes("where sitter.account_id") &&
        sql.includes("account.active_role = 'pet_sitter'"))
      return { rows: values[0] === sitterId ? [{ profile }]
        : values[0] === otherSitterId ? [{ profile: otherProfile }] : [] };
    if (sql.includes("from public.petsy_sitter_availability where account_id"))
      return { rows: values[0] === sitterId ? [{ date: second, closed: null, range: null,
        overrideType: "closed", ranges: null }] : [] };
    if (sql.includes("from public.petsy_booking_occupancy occupied"))
      return { rows: values[0] === sitterId ? (values[1] as string[])
        .filter((day) => occupied.has(day)).map((day) => ({ date: day })) : [] };
    if (sql.includes("from public.petsy_booking_schedule_entries entry"))
      return { rows: values[0] === sitterId ? reservations : [] };
    throw new Error(`Unexpected query: ${sql}`);
  } } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => token === "owner"
    ? { data: { user: { id: "c33576f1-0371-45a8-865e-829ee990174e" } }, error: null }
    : { data: { user: null }, error: new Error("Invalid session") },
  } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/sitter-slots`;
  const call = (id: string, dates: string[], token = "owner") => fetch(url, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sitterId: `sitter-${id}`, serviceName: "Dog walking", dates, petCount: 1 }),
  });
  try {
    assert.equal((await call(sitterId, [first], "invalid")).status, 401);
    assert.equal((await call(sitterId, [first, first])).status, 422);
    assert.equal((await call(sitterId, Array.from({ length: 121 }, (_, index) => {
      const day = new Date(`${first}T12:00:00Z`);
      day.setUTCDate(day.getUTCDate() + index);
      return day.toISOString().slice(0, 10);
    }))).status, 422);
    assert.equal((await call("a22576f1-0371-45a8-865e-829ee990174e", [first])).status, 404);
    queries.length = 0;
    const response = await call(sitterId, [first, second]);
    assert.equal(response.status, 200);
    const body = await response.json() as { today: string; service: { price: number; unit: string; durationMinutes: number };
      availability: { date: string;
      windows: { start: string; end: string; overnight: boolean }[];
      slots: { start: string; end: string; overnight: boolean }[] }[] };
    assert.match(body.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(body.service, { price: 350, unit: "walk", durationMinutes: 60 });
    assert.deepEqual(body.availability, [
      { date: first, windows: [{ start: "09:00", end: "10:00", overnight: false }],
        slots: [{ start: "09:00", end: "10:00", overnight: false }] },
      { date: second, windows: [], slots: [] },
    ]);
    assert.equal(queries.length, 5);
    assert.ok(queries.filter((item) => !item.sql.includes("select active_role, migration_resolution_required"))
      .every((item) => item.values[0] === sitterId));
    occupied.add(first);
    const booked = await call(sitterId, [first]);
    assert.deepEqual((await booked.json() as typeof body).availability[0].slots, []);
    occupied.clear();
    reservations.push({ starts_at: new Date(`${first}T09:00:00+08:00`).toISOString(),
      ends_at: new Date(`${first}T10:00:00+08:00`).toISOString(),
      service_name: "Dog walking", pet_count: 1 });
    const reserved = await call(sitterId, [first]);
    assert.deepEqual((await reserved.json() as typeof body).availability[0].slots, []);
    const other = await call(otherSitterId, [first]);
    assert.deepEqual((await other.json() as typeof body).availability[0].slots,
      [{ start: "11:00", end: "12:00", overnight: false }]);
  } finally {
    server.close();
    await once(server, "close");
  }
});
