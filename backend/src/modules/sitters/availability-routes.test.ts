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
const otherSitterId = "e22576f1-0371-45a8-865e-829ee990174e";
const futureDate = new Date();
futureDate.setUTCDate(futureDate.getUTCDate() + 14);
const date = futureDate.toISOString().slice(0, 10);
const range = { start: "20:00", end: "08:00", overnight: true };
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("sitter availability writes require sitter role and are readable across accounts", async () => {
  const writes: { accountId: string; date: string; closed: boolean | null; range: typeof range | null;
    overrideType?: "closed" | "custom"; ranges?: typeof range[] | null }[] = [];
  const otherWriteTargets: string[] = [];
  let booked = false;
  const query = async (sql: string, values?: unknown[]) => {
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: [{ active_role: values?.[0] === ownerId ? "pet_owner" : "pet_sitter", migration_resolution_required: false }] };
    if (sql.includes("select public.petsy_provider_public_eligible") ||
        sql.includes("select public.petsy_provider_workspace_eligible")) return { rows: [{ eligible: true }] };
    if (sql.includes("for update of sitter"))
      return { rows: values?.[0] === sitterId || values?.[0] === otherSitterId
        ? [{ account_id: values[0] }] : [] };
    if (sql.includes("from public.petsy_booking_occupancy"))
      return { rows: booked ? [{ care_date: date }] : [] };
    if (sql.includes("delete from public.petsy_sitter_availability")) {
      const index = writes.findIndex((item) => item.date === values?.[1]);
      if (index >= 0) writes.splice(index, 1);
      return { rows: [] };
    }
    if (sql.includes("insert into public.petsy_sitter_availability")) {
      if (values?.[0] === otherSitterId) {
        otherWriteTargets.push(values[0] as string);
        return { rows: [{ date: values[1] }] };
      }
      if (values?.[0] !== sitterId) return { rows: [] };
      if (sql.includes("override_type, time_ranges")) {
        const existing = writes.find((item) => item.date === values?.[1]);
        const next = { accountId: sitterId, date: values?.[1] as string, closed: values?.[2] as boolean,
          range: null, overrideType: values?.[3] as "closed" | "custom",
          ranges: values?.[4] ? JSON.parse(values[4] as string) as typeof range[] : null };
        if (existing) Object.assign(existing, next);
        else writes.push(next);
        return { rows: [{ date: values?.[1] }] };
      }
      if (sql.includes("cross join unnest")) {
        const dates = values?.[1] as string[];
        for (const careDate of dates) {
          const existing = writes.find((item) => item.date === careDate);
          if (existing) { existing.closed = false; existing.range = JSON.parse(values?.[2] as string);
            existing.overrideType = undefined; existing.ranges = null; }
          else writes.push({ accountId: sitterId, date: careDate, closed: false, range: JSON.parse(values?.[2] as string) });
        }
        return { rows: dates.map((careDate) => ({ date: careDate })) };
      }
      const existing = writes.find((item) => item.date === values?.[1]);
      if (existing) { existing.closed = values?.[2] as boolean | null;
        existing.overrideType = undefined; existing.ranges = null; }
      else writes.push({ accountId: sitterId, date: values?.[1] as string, closed: values?.[2] as boolean | null, range: null });
      return { rows: [{ date: values?.[1] }] };
    }
    if (sql.includes("from public.petsy_sitter_availability availability"))
      return { rows: writes.filter((item) => item.closed !== null || item.range !== null).map((item) => ({
        account_id: item.accountId, date: item.date, closed: item.closed, range: item.range,
        overrideType: item.overrideType, ranges: item.ranges,
      })) };
    if (sql.includes("from public.petsy_sitter_availability") && sql.includes("where account_id = $1"))
      return { rows: writes.filter((item) => item.accountId === values?.[0]).map((item) => ({
        account_id: item.accountId, date: item.date, closed: item.closed, range: item.range,
        overrideType: item.overrideType, ranges: item.ranges,
      })) };
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "sitter" ? { id: sitterId } : token === "owner" ? { id: ownerId }
      : token === "other-sitter" ? { id: otherSitterId } : null },
    error: ["sitter", "owner", "other-sitter"].includes(token) ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const put = (path: string, token: string, body: unknown) => fetch(`${base}${path}`, {
    method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await fetch(`${base}/v1/sitter-availability`)).status, 200);
    assert.equal((await put("/v1/me/sitter/availability", "sitter", { dates: ["2026-02-30"], range })).status, 422);
    assert.equal((await put("/v1/me/sitter/availability", "sitter", { dates: [date], range: { ...range, overnight: false } })).status, 422);
    assert.equal((await put("/v1/me/sitter/availability", "owner", { dates: [date], range })).status, 403);
    assert.equal(writes.length, 0);
    assert.equal((await put("/v1/me/sitter/availability", "sitter", { dates: [date], range })).status, 200);
    assert.equal((await put("/v1/me/sitter/availability", "other-sitter",
      { sitterId, dates: [date], range })).status, 200);
    assert.deepEqual(otherWriteTargets, [otherSitterId]);
    assert.equal(writes.length, 1);
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "owner", { closed: true })).status, 403);
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { closed: true })).status, 200);
    const listing = await fetch(`${base}/v1/sitter-availability`, { headers: { Authorization: "Bearer owner" } });
    assert.equal(listing.status, 200);
    assert.deepEqual(await listing.json(), { availability: [
      { sitterId: `sitter-${sitterId}`, date, closed: true, range },
    ] });
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { closed: null })).status, 200);
    booked = true;
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { closed: true })).status, 409);
    assert.equal((await put("/v1/me/sitter/availability", "sitter", { dates: [date], range })).status, 409);
    booked = false;
    const reset = await fetch(`${base}/v1/sitter-availability`, { headers: { Authorization: "Bearer owner" } });
    assert.deepEqual(await reset.json(), { availability: [
      { sitterId: `sitter-${sitterId}`, date, closed: null, range },
    ] });
    const morning = { start: "08:00", end: "11:00", overnight: false };
    const afternoon = { start: "13:00", end: "17:00", overnight: false };
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", {
      mode: "custom", windows: [morning, { ...afternoon, start: "10:00" }],
    })).status, 422);
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", {
      mode: "custom", windows: [], closed: true,
    })).status, 422);
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "owner", {
      mode: "custom", windows: [morning, afternoon],
    })).status, 403);
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", {
      mode: "custom", windows: [morning, afternoon],
    })).status, 200);
    const custom = await fetch(`${base}/v1/sitter-availability`);
    assert.deepEqual(await custom.json(), { availability: [
      { sitterId: `sitter-${sitterId}`, date, closed: false, range: morning,
        overrideType: "custom", ranges: [morning, afternoon] },
    ] });
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { mode: "closed" })).status, 200);
    const closed = await fetch(`${base}/v1/sitter-availability`);
    assert.deepEqual(await closed.json(), { availability: [
      { sitterId: `sitter-${sitterId}`, date, closed: true, range: null,
        overrideType: "closed", ranges: null },
    ] });
    booked = true;
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { mode: "weekly" })).status, 409);
    booked = false;
    assert.equal((await put(`/v1/me/sitter/availability/${date}`, "sitter", { mode: "weekly" })).status, 200);
    const regular = await fetch(`${base}/v1/sitter-availability`);
    assert.deepEqual(await regular.json(), { availability: [] });
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
