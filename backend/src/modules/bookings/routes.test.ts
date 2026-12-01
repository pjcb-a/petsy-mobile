import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";
import { validSitter } from "../../testing/sitter-fixture.js";

const sitterId = "b22576f1-0371-45a8-865e-829ee990174e";
const owner1 = "c33576f1-0371-45a8-865e-829ee990174e";
const owner2 = "d33576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

function futureDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 14);
  return date.toISOString().slice(0, 10);
}

test("booking endpoints enforce identity, lifecycle, occupancy and one rating", async () => {
  const date = futureDate();
  const later = new Date(`${date}T12:00:00Z`);
  later.setUTCDate(later.getUTCDate() + 1);
  const laterDate = later.toISOString().slice(0, 10);
  const profile = { ...validSitter, listing: { ...validSitter.listing,
    services: [{ ...validSitter.listing.services[0], scheduling: { durationMinutes: 30 } }],
  }, schedule: {
    mode: "custom", dates: [date, laterDate], weekdays: [],
    dateRanges: {
      [date]: { start: "08:00", end: "17:00", overnight: false },
      [laterDate]: { start: "08:00", end: "17:00", overnight: false },
    },
  } };
  type Row = {
    id: string; owner_id: string; sitter_id: string; status: string;
    details: Record<string, unknown>; created_at: Date; completed_at: Date | null; revision: string;
    rating_score: number | null; rating_comment: string | null; rated_at: Date | null;
  };
  const bookings: Row[] = [];
  let nextRevision = 0;
  const occupancy = new Map<string, string>();
  const scheduleEntries = new Map<string, { care_date: string; starts_at: string; ends_at: string;
    duration_minutes: number; rate_amount: number }[]>();
  let dateOverrides: { date: string; closed: boolean; range: null; overrideType: "custom";
    ranges: { start: string; end: string; overnight: boolean }[] }[] = [];
  const emailEvents: string[] = [];
  let collisionAtInsert = false;
  const roles = new Map([[sitterId, "sitter"], [owner1, "owner"], [owner2, "owner"]]);
  const queries: string[] = [];
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: unknown[] }> => {
    queries.push(sql);
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
    if (sql.includes("from auth.users")) return { rows: [{ email: `${values[0]}@example.com` }] };
    if (sql.includes("insert into public.petsy_email_outbox")) {
      emailEvents.push(values[0] as string);
      return { rows: [] };
    }
    if (sql.includes("from public.petsy_owner_profiles profile")) {
      const id = values[0] as string;
      return { rows: roles.get(id) === "owner" ? [{
        name: id === owner1 ? "Nina Owner" : "Lina Owner", email: `${id}@example.com`,
        address: "Naga City, Camarines Sur", pets: [
          { name: "Milo", breed: "Mixed breed", imageUri: null,
            photoPath: `${id}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg` },
          ...(id === owner1 ? [{ name: "Luna", breed: "Siamese", imageUri: null,
            photoPath: `${id}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg` }] : []),
        ],
      }] : [] };
    }
    if (sql.includes("from public.petsy_sitter_profiles where account_id = $1 for update"))
      return { rows: values[0] === sitterId ? [{ profile }] : [] };
    if (sql.includes("from public.petsy_sitter_availability where account_id"))
      return { rows: dateOverrides.filter((item) => (values[1] as string[]).includes(item.date)) };
    if (sql.includes("from public.petsy_booking_occupancy") && sql.includes("care_date = any"))
      return { rows: (values[1] as string[]).filter((day) => occupancy.has(day) && occupancy.get(day) !== values[2]).map((day) => ({ date: day })) };
    if (sql.includes("from public.petsy_booking_occupancy") && sql.includes("order by"))
      return { rows: [...occupancy].map(([day]) => ({ sitter_id: sitterId, date: day })) };
    if (sql.includes("select id from public.petsy_bookings"))
      return { rows: bookings.filter((row) => row.owner_id === values[0] && row.sitter_id === values[1] &&
        ["pending", "accepted"].includes(row.status) && row.details.serviceName === values[2] &&
        row.details.timePreference === values[3] && JSON.stringify(row.details.dates) === values[4] &&
        JSON.stringify(row.details.selectedPetIndices ?? []) === values[5]).map((row) => ({ id: row.id })) };
    if (sql.includes("insert into public.petsy_bookings")) {
      const row: Row = {
        id: randomUUID(), owner_id: values[0] as string, sitter_id: values[1] as string,
        status: "pending", details: JSON.parse(values[2] as string), created_at: new Date(), revision: String(++nextRevision),
        completed_at: null, rating_score: null, rating_comment: null, rated_at: null,
      };
      bookings.push(row);
      return { rows: [row] };
    }
    if (sql.includes("coalesce(sum(revision)")) {
      const visible = bookings.filter((row) => row.owner_id === values[0] || row.sitter_id === values[0]);
      return { rows: [{ revision: visible.reduce((total, row) => total + BigInt(row.revision), 0n).toString(),
        count: visible.length.toString() }] };
    }
    if (sql.includes("where owner_id = $1 or sitter_id = $1"))
      return { rows: bookings.filter((row) => row.owner_id === values[0] || row.sitter_id === values[0]) };
    if (sql.includes("where id = $1 for update"))
      return { rows: bookings.filter((row) => row.id === values[0]).map((row) => ({ ...row })) };
    if (sql.includes("select active_role from public.petsy_accounts"))
      return { rows: [{ active_role: roles.get(values[0] as string) ?? null }] };
    if (sql.includes("insert into public.petsy_booking_occupancy")) {
      const days = values[2] as string[];
      if (collisionAtInsert || days.some((day) => occupancy.has(day))) {
        collisionAtInsert = false;
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }
      days.forEach((day) => occupancy.set(day, values[1] as string));
      return { rows: [] };
    }
    if (sql.includes("insert into public.petsy_booking_schedule_entries")) {
      scheduleEntries.set(values[0] as string, JSON.parse(values[1] as string));
      return { rows: [] };
    }
    if (sql.includes("update public.petsy_bookings set status")) {
      const row = bookings.find((item) => item.id === values[0])!;
      row.status = values[1] as string;
      row.revision = String(++nextRevision);
      if (row.status === "completed") row.completed_at = new Date();
      return { rows: [row] };
    }
    if (sql.includes("delete from public.petsy_booking_occupancy")) {
      for (const [day, id] of occupancy) if (id === values[0]) occupancy.delete(day);
      return { rows: [] };
    }
    if (sql.includes("delete from public.petsy_booking_schedule_entries")) {
      scheduleEntries.delete(values[0] as string);
      return { rows: [] };
    }
    if (sql.includes("update public.petsy_bookings set rating_score")) {
      const row = bookings.find((item) => item.id === values[0] && item.owner_id === values[1]);
      if (!row || row.status !== "completed" || row.rating_score || roles.get(row.owner_id) !== "owner") return { rows: [] };
      row.rating_score = values[2] as number;
      row.rating_comment = values[3] as string;
      row.rated_at = new Date();
      row.revision = String(++nextRevision);
      return { rows: [row] };
    }
    if (sql.includes("from public.petsy_bookings booking join public.petsy_accounts")) {
      const row = bookings.find((item) => item.id === values[0]);
      return { rows: row ? [{ owner_id: row.owner_id, status: row.status, rating_score: row.rating_score, active_role: roles.get(row.owner_id) }] : [] };
    }
    if (sql.includes("avg(rating_score)")) {
      const scores = bookings.filter((row) => row.rating_score !== null).map((row) => row.rating_score!);
      return { rows: scores.length ? [{ sitter_id: sitterId, average: String(scores.reduce((sum, score) => sum + score, 0) / scores.length), count: String(scores.length) }] : [] };
    }
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "sitter" ? { id: sitterId } : token === "owner1" ? { id: owner1 } : token === "owner2" ? { id: owner2 } : null },
    error: ["sitter", "owner1", "owner2"].includes(token) ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = (path: string, token: string, method = "GET", body?: unknown) => fetch(`${base}${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const input = { sitterId: `sitter-${sitterId}`, serviceName: "Dog walking", dates: [date],
    timePreference: "08:00", careNotes: "Please walk slowly.", introPreferred: false };
  const laterInput = { ...input, dates: [laterDate] };
  try {
    assert.equal((await fetch(`${base}/v1/bookings`)).status, 401);
    assert.equal((await fetch(`${base}/v1/bookings/revision`)).status, 401);
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: "0", count: 0 });
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, dates: ["2020-01-01"] })).status, 422);
    assert.equal((await call("/v1/bookings", "sitter", "POST", input)).status, 403);
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, selectedPetIndices: [] })).status, 422);
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, selectedPetIndices: [1, 1] })).status, 422);
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, selectedPetIndices: [2] })).status, 422);
    const first = await call("/v1/bookings", "owner1", "POST", {
      ...input, selectedPetIndices: [1], petCount: 99, pets: [{ name: "Forged" }],
      servicePrice: 1, serviceDurationMinutes: 1440,
    });
    assert.equal(first.status, 201);
    const firstBooking = (await first.json() as { booking: { id: string; ownerName: string; ownerContact: string; petCount: number;
      servicePrice: number; serviceUnit: string; serviceDurationMinutes: number;
      pets: { name: string; imageUri?: string; photoPath?: string }[] } }).booking;
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, selectedPetIndices: [1] })).status, 409);
    assert.equal(bookings.length, 1);
    assert.equal(firstBooking.ownerName, "Nina Owner");
    assert.equal(firstBooking.ownerContact, `${owner1}@example.com`);
    assert.equal(firstBooking.petCount, 1);
    assert.deepEqual({ price: firstBooking.servicePrice, unit: firstBooking.serviceUnit,
      duration: firstBooking.serviceDurationMinutes }, { price: 350, unit: "walk", duration: 30 });
    assert.deepEqual(firstBooking.pets.map((pet) => pet.name), ["Luna"]);
    assert.equal(firstBooking.pets[0].imageUri, undefined);
    assert.equal(firstBooking.pets[0].photoPath, undefined);
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:request`));
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:request-sent`));
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: "1", count: 1 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner2")).json(), { revision: "0", count: 0 });
    const second = await call("/v1/bookings", "owner2", "POST", input);
    assert.equal(second.status, 201);
    const secondId = (await second.json() as { booking: { id: string } }).booking.id;
    const ownerList = await call("/v1/bookings", "owner1");
    const ownerListBody = await ownerList.json() as { bookings: { id: string }[]; revision: string; count: number };
    assert.deepEqual(ownerListBody.bookings.map((item) => item.id), [firstBooking.id]);
    assert.deepEqual({ revision: ownerListBody.revision, count: ownerListBody.count }, { revision: "1", count: 1 });
    const sitterList = await call("/v1/bookings", "sitter");
    const sitterListBody = await sitterList.json() as { bookings: unknown[]; revision: string; count: number };
    assert.equal(sitterListBody.bookings.length, 2);
    assert.deepEqual({ revision: sitterListBody.revision, count: sitterListBody.count }, { revision: "3", count: 2 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "sitter")).json(), { revision: "3", count: 2 });
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner1", "PUT", { status: "accepted" })).status, 403);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner2", "PUT", { status: "cancelled" })).status, 403);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.deepEqual(scheduleEntries.get(firstBooking.id), [{
      care_date: date,
      starts_at: new Date(`${date}T08:00:00+08:00`).toISOString(),
      ends_at: new Date(`${date}T08:30:00+08:00`).toISOString(),
      service_name: "Dog walking", duration_minutes: 30, rate_amount: 350, rate_unit: "walk",
    }]);
    profile.listing.services[0].price = 450;
    profile.listing.services[0].scheduling.durationMinutes = 120;
    const savedAfterRateChange = await call("/v1/bookings", "owner1");
    assert.deepEqual((await savedAfterRateChange.json() as { bookings: { servicePrice: number; serviceDurationMinutes: number }[] }).bookings
      .map((booking) => [booking.servicePrice, booking.serviceDurationMinutes]), [[350, 30]]);
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: "3", count: 1 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner2")).json(), { revision: "2", count: 1 });
    const occupancyResponse = await call("/v1/sitter-occupancy", "owner2");
    assert.deepEqual(await occupancyResponse.json(), { occupancy: [{ sitterId: `sitter-${sitterId}`, date }] });
    assert.equal((await call(`/v1/bookings/${secondId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal((await call(`/v1/bookings/${secondId}/status`, "owner2", "PUT", { status: "cancelled" })).status, 200);
    assert.equal((await call("/v1/bookings", "owner2", "POST", input)).status, 409);
    roles.set(owner1, "sitter");
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner1", "PUT", { status: "completed" })).status, 403);
    roles.set(owner1, "owner");
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner1", "PUT", { status: "completed" })).status, 200);
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:status:completed`));
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:review-prompt`));
    assert.deepEqual(await (await call("/v1/sitter-occupancy", "owner1")).json(), { occupancy: [{ sitterId: `sitter-${sitterId}`, date }] });
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/rating`, "sitter", "POST", { score: 5, comment: "Great" })).status, 403);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/rating`, "owner1", "POST", { score: 6, comment: "Great" })).status, 422);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/rating`, "owner1", "POST", { score: 5, comment: "Great" })).status, 201);
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:sitter-review`));
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: String(nextRevision), count: 1 });
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/rating`, "owner1", "POST", { score: 4, comment: "Again" })).status, 409);
    assert.deepEqual(await (await call("/v1/sitter-ratings", "owner2")).json(), { ratings: [{ sitterId: `sitter-${sitterId}`, average: 5, count: 1 }] });
    const declined = await call("/v1/bookings", "owner2", "POST", laterInput);
    assert.equal(declined.status, 201);
    const declinedId = (await declined.json() as { booking: { id: string } }).booking.id;
    dateOverrides = [{ date: laterDate, closed: false, range: null, overrideType: "custom",
      ranges: [{ start: "13:00", end: "17:00", overnight: false }] }];
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === declinedId)?.status, "pending");
    dateOverrides = [];
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "declined" })).status, 200);
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    const cancelled = await call("/v1/bookings", "owner2", "POST", laterInput);
    const cancelledId = (await cancelled.json() as { booking: { id: string } }).booking.id;
    assert.equal((await call(`/v1/bookings/${cancelledId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.equal(scheduleEntries.has(cancelledId), true);
    assert.equal((await call(`/v1/bookings/${cancelledId}/status`, "owner2", "PUT", { status: "cancelled" })).status, 200);
    assert.equal(scheduleEntries.has(cancelledId), false);
    assert.deepEqual(await (await call("/v1/sitter-occupancy", "owner1")).json(), { occupancy: [{ sitterId: `sitter-${sitterId}`, date }] });
    const raced = await call("/v1/bookings", "owner2", "POST", laterInput);
    const racedId = (await raced.json() as { booking: { id: string } }).booking.id;
    collisionAtInsert = true;
    assert.equal((await call(`/v1/bookings/${racedId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === racedId)?.status, "pending");
    // A transaction can commit revision 14 before another transaction commits 13.
    bookings.find((item) => item.id === racedId)!.revision = String(nextRevision + 2);
    const beforeLateCommit = await (await call("/v1/bookings/revision", "sitter")).json() as { revision: string; count: number };
    const largestRevision = nextRevision + 2;
    const olderRow = bookings.find((item) => item.id === secondId)!;
    const previousRevision = Number(olderRow.revision);
    olderRow.revision = String(largestRevision - 1);
    assert.equal(Math.max(...bookings.map((item) => Number(item.revision))), largestRevision);
    const afterLateCommit = await (await call("/v1/bookings/revision", "sitter")).json() as { revision: string; count: number };
    assert.equal(afterLateCommit.count, beforeLateCommit.count);
    assert.equal(BigInt(afterLateCommit.revision) - BigInt(beforeLateCommit.revision),
      BigInt(largestRevision - 1 - previousRevision));
    assert.notEqual(afterLateCommit.revision, beforeLateCommit.revision);
    assert.equal((await (await call("/v1/bookings", "sitter")).json() as { revision: string }).revision,
      afterLateCommit.revision);
    assert.ok(queries.includes("BEGIN"));
    assert.ok(queries.includes("COMMIT"));
    assert.ok(queries.includes("ROLLBACK"));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
