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
import type { SitterInput } from "../sitters/schema.js";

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
  const paymentInfo = { bankName: "Test Bank", bankAccountNumber: "000000000000",
    bankAccountName: "Test Account", gcashNumber: "+639000000000", gcashAccountName: "Test Account",
    depositInstruction: "Test deposit instruction.", finalBalanceInstruction: "Test balance instruction." };
  const profile = { ...validSitter, paymentInfo, listing: { ...validSitter.listing,
    services: [{ ...validSitter.listing.services[0], scheduling: { durationMinutes: 30,
      maxConcurrentAppointments: 3 } }],
  }, schedule: {
    mode: "custom", dates: [date, laterDate], weekdays: [],
    dateRanges: {
      [date]: { start: "08:00", end: "17:00", overnight: false },
      [laterDate]: { start: "08:00", end: "17:00", overnight: false },
    },
  } };
  let bookingProfile: unknown = profile;
  type Row = {
    id: string; owner_id: string; sitter_id: string; status: string;
    details: Record<string, unknown>; created_at: Date; completed_at: Date | null; revision: string;
    rating_score: number | null; rating_comment: string | null; rated_at: Date | null;
  };
  const bookings: Row[] = [];
  const quoteRows: { id: string; booking_id: string; provider_id: string; owner_id: string; version: number;
    catalog_version: number | null; schedule: Record<string, unknown>; line_items: unknown[];
    total_centavos: number; explanation: string; created_at: Date }[] = [];
  const quoteDecisions: { quote_id: string; booking_id: string; actor_id: string; action: string; note: string;
    proposed_schedule: unknown; created_at: Date }[] = [];
  let nextRevision = 0;
  const occupancy = new Map<string, Set<string>>();
  const scheduleEntries = new Map<string, { care_date: string; starts_at: string; ends_at: string;
    duration_minutes: number; rate_amount: number }[]>();
  let dateOverrides: { date: string; closed: boolean; range: null; overrideType: "custom";
    ranges: { start: string; end: string; overnight: boolean }[] }[] = [];
  const emailEvents: string[] = [];
  const emailPaths = new Map<string, string>();
  const quoteAlerts: { recipient: string; reference: string }[] = [];
  let collisionAtInsert = false;
  let failScheduleInsert = false;
  let transactionSnapshot: { bookings: Row[]; occupancy: Map<string, Set<string>>;
    scheduleEntries: typeof scheduleEntries; emailCount: number } | null = null;
  const roles = new Map([[sitterId, "sitter"], [owner1, "owner"], [owner2, "owner"]]);
  const queries: string[] = [];
  const catalogServiceId = "00000000-0000-4000-8000-000000000011";
  const savedEstimateId = "00000000-0000-4000-8000-000000000012";
  const savedPetId = "00000000-0000-4000-8000-000000000013";
  let savedEstimate: unknown = null;
  let catalogVersion = 1;
  let catalogPrice = 35000;
  let visible = true;
  let classification: "independent" | "organization" = "independent";
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: unknown[] }> => {
    queries.push(sql);
    if (sql === "BEGIN") {
      transactionSnapshot = { bookings: structuredClone(bookings),
        occupancy: new Map([...occupancy].map(([day, ids]) => [day, new Set(ids)])),
        scheduleEntries: new Map(scheduleEntries), emailCount: emailEvents.length };
      return { rows: [] };
    }
    if (sql === "COMMIT") { transactionSnapshot = null; return { rows: [] }; }
    if (sql === "ROLLBACK") {
      if (transactionSnapshot) {
        bookings.splice(0, bookings.length, ...transactionSnapshot.bookings);
        occupancy.clear();
        for (const [day, ids] of transactionSnapshot.occupancy) occupancy.set(day, ids);
        scheduleEntries.clear();
        for (const [id, entries] of transactionSnapshot.scheduleEntries) scheduleEntries.set(id, entries);
        emailEvents.length = transactionSnapshot.emailCount;
      }
      transactionSnapshot = null;
      return { rows: [] };
    }
    if (sql.includes("from auth.users")) return { rows: [{ email: `${values[0]}@example.com` }] };
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: [{ active_role: roles.get(values[0] as string) === "owner" ? "pet_owner" : "pet_sitter",
        migration_resolution_required: false }] };
    if (sql.includes("select public.petsy_provider_public_eligible"))
      return { rows: [{ eligible: values[0] === sitterId && visible }] };
    if (sql.includes("select public.petsy_provider_workspace_eligible"))
      return { rows: [{ eligible: true }] };
    if (sql.includes("insert into public.petsy_email_outbox")) {
      emailEvents.push(values[0] as string);
      emailPaths.set(String(values[0]), JSON.parse(String(values[2])).path);
      return { rows: [] };
    }
    if (sql.includes("insert into public.petsy_notifications") && sql.includes("'booking_quoted'")) {
      quoteAlerts.push({ recipient: String(values[0]), reference: String(values[1]) });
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
    if (sql.includes("select catalog from public.petsy_provider_catalog_versions"))
      return { rows: [{ catalog: { providerId: sitterId, version: catalogVersion,
        currency: "PHP", source: "authorized", sizePolicies: [], addOns: [],
        services: [{ id: catalogServiceId, name: "Drop-in visits", description: "Test visit",
          imagePaths: [], petTypes: ["Dog"], durationOptions: [], durationPrices: [],
          active: true, advertisedPrice: { method: "fixed", amountCentavos: catalogPrice },
          advertisedBasis: ["visit"], chargeBasis: ["visit"], coverageRestriction: null,
          sizeSurcharges: [], requireNondecreasingSizeFees: false }] } }] };
    if (sql.includes("select snapshot from public.petsy_provider_price_estimates"))
      return { rows: values[0] === savedEstimateId && values[1] === owner1 ?
        [{ snapshot: savedEstimate }] : [] };
    if (sql.includes("select id, position, profile from public.petsy_pets"))
      return { rows: values[0] === owner1 ? [{ id: savedPetId, position: 0,
        profile: { weightKg: null } }] : [] };
    if (sql.includes("select sitter.profile, sitter.provider_classification from public.petsy_sitter_profiles sitter"))
      return { rows: values[0] === sitterId &&
        (classification === "independent" || !sql.includes("provider_classification = 'independent'")) &&
        (visible || !sql.includes("petsy_provider_public_eligible"))
        ? [{ profile: bookingProfile, provider_classification: classification }] : [] };
    if (sql.includes("select sitter.profile from public.petsy_sitter_profiles sitter"))
      return { rows: values[0] === sitterId &&
        (visible || !sql.includes("petsy_provider_public_eligible")) ? [{ profile: bookingProfile }] : [] };
    if (sql.includes("from public.petsy_sitter_profiles") && sql.includes("where account_id = $1"))
      return { rows: values[0] === sitterId ? [sql.includes("provider_classification")
        ? { profile: bookingProfile, provider_classification: classification } : { profile: bookingProfile }] : [] };
    if (sql.includes("from public.petsy_sitter_availability where account_id"))
      return { rows: dateOverrides.filter((item) => (values[1] as string[]).includes(item.date)) };
    if (sql.includes("from public.petsy_booking_occupancy occupied"))
      return { rows: (values[1] as string[]).filter((day) =>
        [...(occupancy.get(day) ?? [])].some((id) => !scheduleEntries.has(id))).map((day) => ({ date: day })) };
    if (sql.includes("from public.petsy_booking_occupancy") && sql.includes("order by"))
      return { rows: [...occupancy.keys()].map((day) => ({ sitter_id: sitterId, date: day })) };
    if (sql.includes("from public.petsy_booking_schedule_entries entry"))
      return { rows: bookings.filter((row) => row.sitter_id === values[0] &&
        ["accepted", "completed"].includes(row.status)).flatMap((row) =>
        (scheduleEntries.get(row.id) ?? []).map((entry) => ({ starts_at: entry.starts_at,
          ends_at: entry.ends_at, service_name: row.details.serviceName,
          pet_count: row.details.petCount }))) };
    if (sql.includes("select id from public.petsy_bookings"))
      return { rows: bookings.filter((row) => row.owner_id === values[0] && row.sitter_id === values[1] &&
        ["pending", "accepted"].includes(row.status) && row.details.serviceName === values[2] &&
        row.details.timePreference === values[3] && JSON.stringify(row.details.dates) === values[4] &&
        JSON.stringify(row.details.selectedPetIndices ?? []) === values[5] &&
        JSON.stringify(row.details.timePreferences ?? {}) === values[6]).map((row) => ({ id: row.id })) };
    if (sql.includes("select owner_id, sitter_id from public.petsy_bookings where id = $1 and (owner_id = $2")) {
      const row = bookings.find((item) => item.id === values[0] && (item.owner_id === values[1] || item.sitter_id === values[1]));
      return { rows: row ? [{ owner_id: row.owner_id, sitter_id: row.sitter_id }] : [] };
    }
    if (sql.includes("from public.petsy_booking_quotes where booking_id = $1 order by version"))
      return { rows: quoteRows.filter((item) => item.booking_id === values[0]) };
    if (sql.includes("from public.petsy_booking_quote_responses response where response.booking_id = $1"))
      return { rows: quoteDecisions.filter((item) => item.booking_id === values[0]) };
    if (sql.includes("select sitter.profile->'paymentInfo' as payment_info")) {
      const booking = bookings.find((item) => item.id === values[0] && item.owner_id === values[1]);
      const latestQuote = booking && quoteRows.filter((item) => item.booking_id === booking.id)
        .sort((a, b) => b.version - a.version)[0];
      const latestDecision = latestQuote && quoteDecisions.filter((item) => item.quote_id === latestQuote.id &&
        item.actor_id === booking?.owner_id).sort((a, b) => b.created_at.getTime() - a.created_at.getTime())[0];
      return { rows: booking && latestDecision?.action === "approved" &&
        ["pending", "accepted", "completed"].includes(booking.status)
        ? [{ payment_info: paymentInfo, provider_name: "Pet Nanny - Bicol",
          contact_email: "petnannybicol@gmail.com", facebook_url: "https://facebook.com/petnannybicol" }]
        : [] };
    }
    if (sql.includes("from public.petsy_bookings where id = $1 and sitter_id = $2 for update"))
      return { rows: bookings.filter((row) => row.id === values[0] && row.sitter_id === values[1]) };
    if (sql.includes("from public.petsy_bookings where id = $1 and owner_id = $2 for update"))
      return { rows: bookings.filter((row) => row.id === values[0] && row.owner_id === values[1]) };
    if (sql.includes("select max(version)::integer as version from public.petsy_booking_quotes"))
      return { rows: [{ version: Math.max(0, ...quoteRows.filter((item) => item.booking_id === values[0]).map((item) => item.version)) }] };
    if (sql.includes("insert into public.petsy_booking_quotes")) {
      const item = { id: randomUUID(), booking_id: values[0] as string, provider_id: values[1] as string,
        owner_id: values[2] as string, version: values[3] as number, catalog_version: values[4] as number | null,
        schedule: JSON.parse(values[5] as string), line_items: JSON.parse(values[6] as string),
        total_centavos: values[7] as number, explanation: values[8] as string, created_at: new Date() };
      quoteRows.push(item);
      return { rows: [{ id: item.id }] };
    }
    if (sql.includes("from public.petsy_booking_quotes quote") && sql.includes("quote.owner_id = $3"))
      return { rows: quoteRows.filter((item) => item.id === values[0] && item.booking_id === values[1] && item.owner_id === values[2] &&
        item.version === Math.max(0, ...quoteRows.filter((q) => q.booking_id === values[1]).map((q) => q.version))) };
    if (sql.includes("from public.petsy_booking_quotes quote") && sql.includes("select quote.id, quote.version")) {
      const latest = quoteRows.filter((item) => item.booking_id === values[0]).sort((a, b) => b.version - a.version)[0];
      const decision = latest && quoteDecisions.filter((item) => item.quote_id === latest.id && item.actor_id === values[1])
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())[0];
      return { rows: latest && decision?.action === "approved" ? [latest] : [] };
    }
    if (sql.includes("insert into public.petsy_booking_quote_responses")) {
      quoteDecisions.push({ quote_id: values[0] as string, booking_id: values[1] as string,
        actor_id: values[2] as string, action: values[3] as string, note: values[4] as string,
        proposed_schedule: values[5] ? JSON.parse(String(values[5])) : null, created_at: new Date() });
      return { rows: [] };
    }
    if (sql.includes("update public.petsy_bookings set updated_at = now(), revision")) {
      const row = bookings.find((item) => item.id === values[0])!;
      row.revision = String(++nextRevision);
      return { rows: [] };
    }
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
      return { rows: bookings.filter((row) => row.owner_id === values[0] || row.sitter_id === values[0]).map((row) => {
        const latest = quoteRows.filter((quote) => quote.booking_id === row.id).at(-1);
        const action = latest && quoteDecisions.filter((decision) => decision.quote_id === latest.id && decision.actor_id === values[0]).at(-1)?.action;
        return { ...row, owner_quote_state: row.owner_id === values[0] && row.status === "pending" && latest ? action ?? "review" : null };
      }) };
    if (sql.includes("where id = $1 for update"))
      return { rows: bookings.filter((row) => row.id === values[0]).map((row) => ({ ...row })) };
    if (sql.includes("select active_role from public.petsy_accounts"))
      return { rows: [{ active_role: roles.get(values[0] as string) === "owner" ? "pet_owner" : "pet_sitter" }] };
    if (sql.includes("insert into public.petsy_booking_occupancy")) {
      const days = values[2] as string[];
      if (collisionAtInsert || days.some((day) => occupancy.get(day)?.has(values[1] as string))) {
        collisionAtInsert = false;
        throw Object.assign(new Error("duplicate"), { code: "23505" });
      }
      days.forEach((day) => {
        const ids = occupancy.get(day) ?? new Set<string>();
        ids.add(values[1] as string);
        occupancy.set(day, ids);
      });
      return { rows: [] };
    }
    if (sql.includes("insert into public.petsy_booking_schedule_entries")) {
      const entries = JSON.parse(values[1] as string);
      scheduleEntries.set(values[0] as string, entries);
      if (failScheduleInsert) {
        failScheduleInsert = false;
        throw Object.assign(new Error("invalid schedule entry"), { code: "23514" });
      }
      return { rows: entries.map((entry: { care_date: string }) => ({ care_date: entry.care_date })) };
    }
    if (sql.includes("from public.petsy_booking_schedule_entries")) {
      if (sql.includes("booking_id = any"))
        return { rows: (values[0] as string[]).flatMap((id) =>
          (scheduleEntries.get(id) ?? []).map((entry) => ({ ...entry, booking_id: id }))) };
      return { rows: scheduleEntries.get(values[0] as string) ?? [] };
    }
    if (sql.includes("update public.petsy_bookings set status")) {
      const row = bookings.find((item) => item.id === values[0])!;
      row.status = values[1] as string;
      if (values[2]) row.details = JSON.parse(values[2] as string);
      row.revision = String(++nextRevision);
      if (row.status === "completed") row.completed_at = new Date();
      return { rows: [row] };
    }
    if (sql.includes("delete from public.petsy_booking_occupancy")) {
      for (const [day, ids] of occupancy) {
        ids.delete(values[0] as string);
        if (!ids.size) occupancy.delete(day);
      }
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
      return { rows: row ? [{ owner_id: row.owner_id, status: row.status, rating_score: row.rating_score,
        active_role: roles.get(row.owner_id) === "owner" ? "pet_owner" : "pet_sitter" }] : [] };
    }
    if (sql.includes("avg(rating_score)")) {
      const scores = bookings.filter((row) => row.rating_score !== null).map((row) => row.rating_score!);
      return { rows: scores.length ? [{ sitter_id: sitterId, average: String(scores.reduce((sum, score) => sum + score, 0) / scores.length), count: String(scores.length) }] : [] };
    }
    if (sql.includes("coalesce(rated_at, created_at) as reviewed_at"))
      return { rows: bookings.filter((row) => row.sitter_id === values[0] && row.status === "completed" && row.rating_score !== null)
        .map((row) => ({ id: row.id, rating_score: row.rating_score, rating_comment: row.rating_comment,
          reviewed_at: row.rated_at ?? row.created_at })) };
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
  async function issueQuote(id: string, ownerToken: "owner1" | "owner2", updatedSchedule?: Record<string, unknown>) {
    const booking = bookings.find((item) => item.id === id)!;
    const durationMinutes = Number(booking.details.serviceDurationMinutes ?? 1440);
    const lineItems = [{ kind: "service", label: `${booking.details.serviceName} · provider rate`,
      amountCentavos: Math.round(Number(booking.details.servicePrice ?? 1) * 100) *
        (booking.details.dates as string[]).length }];
    const issued = await call(`/v1/bookings/${id}/quotes`, "sitter", "POST", { schedule: updatedSchedule ?? {
      dates: booking.details.dates, timePreference: booking.details.timePreference,
      ...(booking.details.timePreferences ? { timePreferences: booking.details.timePreferences } : {}),
      ...(booking.details.overnightStay ? { checkOutTime: booking.details.checkOutTime } : {}), durationMinutes,
    }, lineItems, explanation: "Schedule and amount confirmed." });
    assert.equal(issued.status, 201, await issued.clone().text());
    const quote = (await issued.json() as { quote: { id: string } }).quote;
    const quoteHistory = await call(`/v1/bookings/${id}/quotes`, ownerToken);
    const history = await quoteHistory.json() as { quotes: { id: string; totalCentavos: number }[] };
    assert.equal(quoteHistory.status, 200);
    assert.equal(history.quotes.at(-1)?.id, quote.id);
    assert.equal(history.quotes.at(-1)?.totalCentavos, lineItems[0].amountCentavos);
    return quote.id;
  }
  async function quoteAndApprove(id: string, ownerToken: "owner1" | "owner2") {
    const quoteId = await issueQuote(id, ownerToken);
    const approved = await call(`/v1/bookings/${id}/quotes/${quoteId}/respond`, ownerToken, "POST", { action: "approved" });
    assert.equal(approved.status, 200, await approved.clone().text());
  }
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
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input,
      catalogServiceId: "00000000-0000-4000-8000-000000000001" })).status, 409);
    classification = "organization";
    bookingProfile = { ...profile, schedule: { mode: "none", dates: [], weekdays: [] } };
    const first = await call("/v1/bookings", "owner1", "POST", {
      ...input, selectedPetIndices: [1], petCount: 99, pets: [{ name: "Forged" }],
      servicePrice: 1, serviceDurationMinutes: 1440,
    });
    assert.equal(first.status, 201);
    classification = "independent";
    bookingProfile = profile;
    const firstBooking = (await first.json() as { booking: { id: string; ownerName: string; ownerContact: string; petCount: number;
      servicePrice: number; serviceUnit: string; serviceDurationMinutes: number;
      providerClassification: string; quotationRequired: boolean; requestedSchedule: { dates: string[] };
      pets: { name: string; imageUri?: string; photoPath?: string }[];
      scheduleEntries: { date: string; startsAt: string; endsAt: string; rateAmount: number; durationMinutes: number }[] } }).booking;
    assert.equal((await call("/v1/bookings", "owner1", "POST", { ...input, selectedPetIndices: [1] })).status, 409);
    assert.equal(bookings.length, 1);
    assert.equal(firstBooking.ownerName, "Nina Owner");
    assert.equal(firstBooking.ownerContact, `${owner1}@example.com`);
    assert.equal(firstBooking.petCount, 1);
    assert.equal(firstBooking.providerClassification, "organization");
    assert.equal(firstBooking.quotationRequired, true);
    assert.deepEqual(firstBooking.requestedSchedule.dates, [date]);
    assert.deepEqual({ price: firstBooking.servicePrice, unit: firstBooking.serviceUnit,
      duration: firstBooking.serviceDurationMinutes }, { price: 350, unit: "walk", duration: 30 });
    assert.deepEqual(firstBooking.pets.map((pet) => pet.name), ["Luna"]);
    assert.equal(firstBooking.pets[0].imageUri, undefined);
    assert.equal(firstBooking.pets[0].photoPath, undefined);
    assert.equal(scheduleEntries.has(firstBooking.id), false);
    assert.deepEqual(firstBooking.scheduleEntries, []);
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:request`));
    assert.ok(emailEvents.includes(`booking:${firstBooking.id}:request-sent`));
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: "1", count: 1 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner2")).json(), { revision: "0", count: 0 });
    const second = await call("/v1/bookings", "owner2", "POST", input);
    assert.equal(second.status, 201);
    const secondId = (await second.json() as { booking: { id: string } }).booking.id;
    const ownerList = await call("/v1/bookings", "owner1");
    const ownerListBody = await ownerList.json() as { bookings: { id: string; scheduleEntries: { date: string }[] }[];
      revision: string; count: number };
    assert.deepEqual(ownerListBody.bookings.map((item) => item.id), [firstBooking.id]);
    assert.deepEqual(ownerListBody.bookings[0].scheduleEntries.map((entry) => entry.date), []);
    assert.deepEqual({ revision: ownerListBody.revision, count: ownerListBody.count }, { revision: "1", count: 1 });
    const sitterList = await call("/v1/bookings", "sitter");
    const sitterListBody = await sitterList.json() as { bookings: unknown[]; revision: string; count: number };
    assert.equal(sitterListBody.bookings.length, 2);
    assert.deepEqual({ revision: sitterListBody.revision, count: sitterListBody.count }, { revision: "3", count: 2 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "sitter")).json(), { revision: "3", count: 2 });
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner1", "PUT", { status: "accepted" })).status, 403);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "owner2", "PUT", { status: "cancelled" })).status, 403);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/payment-info`, "owner1")).status, 404);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/payment-info`, "sitter")).status, 404);
    classification = "organization";
    await quoteAndApprove(firstBooking.id, "owner1");
    const ownerPaymentInfo = await call(`/v1/bookings/${firstBooking.id}/payment-info`, "owner1");
    assert.equal(ownerPaymentInfo.status, 200);
    assert.deepEqual((await ownerPaymentInfo.json() as { paymentInfo: typeof paymentInfo }).paymentInfo, paymentInfo);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/payment-info`, "owner2")).status, 404);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.equal((await call(`/v1/bookings/${firstBooking.id}/payment-info`, "owner1")).status, 200);
    classification = "independent";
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
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner1")).json(), { revision: "5", count: 1 });
    assert.deepEqual(await (await call("/v1/bookings/revision", "owner2")).json(), { revision: "2", count: 1 });
    const occupancyResponse = await call("/v1/sitter-occupancy", "owner2");
    assert.deepEqual(await occupancyResponse.json(), { occupancy: [{ sitterId: `sitter-${sitterId}`, date }] });
    await quoteAndApprove(secondId, "owner2");
    assert.equal((await call(`/v1/bookings/${secondId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal((await call(`/v1/bookings/${secondId}/status`, "owner2", "PUT", { status: "cancelled" })).status, 200);
    assert.equal(scheduleEntries.has(secondId), true);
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
    const publicReviews = await fetch(`${base}/v1/sitters/sitter-${sitterId}/reviews`);
    assert.equal(publicReviews.status, 200);
    const reviewRows = await publicReviews.json() as { reviews: { id: string; score: number; comment: string }[] };
    assert.deepEqual(reviewRows.reviews.map(({ id, score, comment }) => ({ id, score, comment })),
      [{ id: firstBooking.id, score: 5, comment: "Great" }]);
    assert.ok(queries.some((sql) => sql.includes("coalesce(rated_at, created_at) as reviewed_at") &&
      sql.includes("status = 'completed'") && sql.includes("petsy_provider_listing_eligible")));
    const declined = await call("/v1/bookings", "owner2", "POST", laterInput);
    assert.equal(declined.status, 201);
    const declinedId = (await declined.json() as { booking: { id: string } }).booking.id;
    await quoteAndApprove(declinedId, "owner2");
    dateOverrides = [{ date: laterDate, closed: false, range: null, overrideType: "custom",
      ranges: [{ start: "13:00", end: "17:00", overnight: false }] }];
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === declinedId)?.status, "pending");
    dateOverrides = [];
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "declined" })).status, 200);
    assert.equal(scheduleEntries.has(declinedId), true);
    assert.equal((await call(`/v1/bookings/${declinedId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    const cancelled = await call("/v1/bookings", "owner2", "POST", laterInput);
    const cancelledId = (await cancelled.json() as { booking: { id: string } }).booking.id;
    await quoteAndApprove(cancelledId, "owner2");
    assert.equal((await call(`/v1/bookings/${cancelledId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.equal(scheduleEntries.has(cancelledId), true);
    assert.equal((await call(`/v1/bookings/${cancelledId}/status`, "owner2", "PUT", { status: "cancelled" })).status, 200);
    assert.equal(scheduleEntries.has(cancelledId), true);
    assert.deepEqual(await (await call("/v1/sitter-occupancy", "owner1")).json(), { occupancy: [{ sitterId: `sitter-${sitterId}`, date }] });
    const raced = await call("/v1/bookings", "owner2", "POST", laterInput);
    const racedId = (await raced.json() as { booking: { id: string } }).booking.id;
    await quoteAndApprove(racedId, "owner2");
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
    collisionAtInsert = false;
    const thirdDate = new Date(`${laterDate}T12:00:00Z`);
    thirdDate.setUTCDate(thirdDate.getUTCDate() + 1);
    const fourthDate = new Date(thirdDate);
    fourthDate.setUTCDate(fourthDate.getUTCDate() + 1);
    const morningDate = thirdDate.toISOString().slice(0, 10);
    const afternoonDate = fourthDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(morningDate, afternoonDate);
    profile.schedule.dateRanges[morningDate] = { start: "09:00", end: "12:00", overnight: false };
    profile.schedule.dateRanges[afternoonDate] = { start: "13:00", end: "16:00", overnight: false };
    const parentCountBeforeMulti = bookings.length;
    const multi = await call("/v1/bookings", "owner1", "POST", { ...input,
      dates: [morningDate, afternoonDate], selectedPetIndices: [1],
      timePreference: "09:00", timePreferences: { [morningDate]: "09:00", [afternoonDate]: "14:00" } });
    assert.equal(multi.status, 201);
    const multiBooking = (await multi.json() as { booking: { id: string;
      scheduleEntries: { date: string; startsAt: string; rateAmount: number }[] } }).booking;
    const multiId = multiBooking.id;
    assert.equal(bookings.length, parentCountBeforeMulti + 1);
    assert.equal(scheduleEntries.get(multiId)?.length, 2);
    assert.deepEqual(multiBooking.scheduleEntries.map((entry) => [entry.date, entry.rateAmount]),
      [[morningDate, 450], [afternoonDate, 450]]);
    assert.deepEqual(scheduleEntries.get(multiId)?.map((entry) => [entry.care_date, entry.starts_at]), [
      [morningDate, new Date(`${morningDate}T09:00:00+08:00`).toISOString()],
      [afternoonDate, new Date(`${afternoonDate}T14:00:00+08:00`).toISOString()],
    ]);
    await quoteAndApprove(multiId, "owner1");
    assert.equal((await call(`/v1/bookings/${multiId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.deepEqual(scheduleEntries.get(multiId)?.map((entry) => [entry.care_date, entry.starts_at]), [
      [morningDate, new Date(`${morningDate}T09:00:00+08:00`).toISOString()],
      [afternoonDate, new Date(`${afternoonDate}T14:00:00+08:00`).toISOString()],
    ]);
    const fifthDate = new Date(fourthDate);
    fifthDate.setUTCDate(fifthDate.getUTCDate() + 1);
    const failedDate = fifthDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(failedDate);
    profile.schedule.dateRanges[failedDate] = { start: "09:00", end: "12:00", overnight: false };
    const beforeFailure = { bookings: bookings.length, entries: scheduleEntries.size, emails: emailEvents.length };
    failScheduleInsert = true;
    const failed = await call("/v1/bookings", "owner1", "POST", { ...input,
      dates: [failedDate], selectedPetIndices: [1], timePreference: "09:00" });
    assert.equal(failed.status, 422);
    assert.deepEqual({ bookings: bookings.length, entries: scheduleEntries.size, emails: emailEvents.length }, beforeFailure);
    const sixthDate = new Date(fifthDate);
    sixthDate.setUTCDate(sixthDate.getUTCDate() + 1);
    const legacyDate = sixthDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(legacyDate);
    profile.schedule.dateRanges[legacyDate] = { start: "09:00", end: "12:00", overnight: false };
    const legacy = await call("/v1/bookings", "owner1", "POST", { ...input,
      dates: [legacyDate], selectedPetIndices: [1], timePreference: "09:00" });
    const legacyId = (await legacy.json() as { booking: { id: string } }).booking.id;
    scheduleEntries.delete(legacyId); // A pending request created before schedule entries were persisted.
    await quoteAndApprove(legacyId, "owner1");
    const legacyAccepted = await call(`/v1/bookings/${legacyId}/status`, "sitter", "PUT", { status: "accepted" });
    assert.equal(legacyAccepted.status, 200);
    assert.deepEqual(scheduleEntries.get(legacyId)?.map((entry) => entry.care_date), [legacyDate]);
    const seventhDate = new Date(sixthDate);
    seventhDate.setUTCDate(seventhDate.getUTCDate() + 1);
    const eighthDate = new Date(seventhDate);
    eighthDate.setUTCDate(eighthDate.getUTCDate() + 1);
    const partialDates = [seventhDate, eighthDate].map((day) => day.toISOString().slice(0, 10));
    profile.schedule.dates.push(...partialDates);
    for (const day of partialDates)
      profile.schedule.dateRanges[day] = { start: "09:00", end: "12:00", overnight: false };
    const partial = await call("/v1/bookings", "owner1", "POST", { ...input,
      dates: partialDates, selectedPetIndices: [1], timePreference: "09:00" });
    const partialId = (await partial.json() as { booking: { id: string } }).booking.id;
    scheduleEntries.set(partialId, scheduleEntries.get(partialId)!.slice(0, 1));
    await quoteAndApprove(partialId, "owner1");
    assert.equal((await call(`/v1/bookings/${partialId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === partialId)?.status, "pending");
    assert.equal([...occupancy.values()].some((ids) => ids.has(partialId)), false);
    const ninthDate = new Date(eighthDate);
    ninthDate.setUTCDate(ninthDate.getUTCDate() + 1);
    const sharedDate = ninthDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(sharedDate);
    profile.schedule.dateRanges[sharedDate] = { start: "09:00", end: "16:00", overnight: false };
    const sharedInput = { ...input, dates: [sharedDate], timePreference: "09:00" };
    const sharedFirst = await call("/v1/bookings", "owner1", "POST", sharedInput);
    const sharedFirstId = (await sharedFirst.json() as { booking: { id: string } }).booking.id;
    const sharedConflict = await call("/v1/bookings", "owner2", "POST", sharedInput);
    const sharedConflictId = (await sharedConflict.json() as { booking: { id: string } }).booking.id;
    const sharedLater = await call("/v1/bookings", "owner2", "POST",
      { ...sharedInput, timePreference: "11:00" });
    const sharedLaterId = (await sharedLater.json() as { booking: { id: string } }).booking.id;
    const tenthDate = new Date(ninthDate);
    tenthDate.setUTCDate(tenthDate.getUTCDate() + 1);
    const freeDate = tenthDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(freeDate);
    profile.schedule.dateRanges[freeDate] = { start: "09:00", end: "16:00", overnight: false };
    const sharedMulti = await call("/v1/bookings", "owner2", "POST",
      { ...sharedInput, dates: [sharedDate, freeDate] });
    const sharedMultiId = (await sharedMulti.json() as { booking: { id: string } }).booking.id;
    assert.equal(sharedFirst.status, 201);
    assert.equal(sharedConflict.status, 201);
    assert.equal(sharedLater.status, 201);
    assert.equal(sharedMulti.status, 201);
    await quoteAndApprove(sharedFirstId, "owner1");
    assert.equal((await call(`/v1/bookings/${sharedFirstId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    await quoteAndApprove(sharedConflictId, "owner2");
    assert.equal((await call(`/v1/bookings/${sharedConflictId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === sharedConflictId)?.status, "pending");
    await quoteAndApprove(sharedMultiId, "owner2");
    assert.equal((await call(`/v1/bookings/${sharedMultiId}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal(bookings.find((item) => item.id === sharedMultiId)?.status, "pending");
    assert.equal(occupancy.has(freeDate), false);
    await quoteAndApprove(sharedLaterId, "owner2");
    assert.equal((await call(`/v1/bookings/${sharedLaterId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    assert.deepEqual([...occupancy.get(sharedDate)!].sort(), [sharedFirstId, sharedLaterId].sort());
    const stayStartDate = new Date(tenthDate);
    stayStartDate.setUTCDate(stayStartDate.getUTCDate() + 1);
    const staySecondDate = new Date(stayStartDate);
    staySecondDate.setUTCDate(staySecondDate.getUTCDate() + 1);
    const stayStart = stayStartDate.toISOString().slice(0, 10);
    const staySecond = staySecondDate.toISOString().slice(0, 10);
    const stayCheckout = new Date(staySecondDate);
    stayCheckout.setUTCDate(stayCheckout.getUTCDate() + 1);
    const checkoutDate = stayCheckout.toISOString().slice(0, 10);
    profile.listing.longStayNights = 2;
    (profile.listing.services as SitterInput["listing"]["services"]).push({
      name: "Overnight care", description: "Stay with pets overnight", price: 1200,
      unit: "night", scheduling: { overnightAvailability: {
        weekdays: [stayStartDate.getUTCDay(), staySecondDate.getUTCDay()],
        checkIn: { start: "18:00", end: "19:00" },
        checkOut: { start: "08:00", end: "09:00" },
      } },
    });
    const stayInput = { ...input, serviceName: "Overnight care", dates: [stayStart, staySecond],
      timePreference: "18:00", checkOutTime: "09:00", overnightStay: true };
    assert.equal((await call("/v1/bookings", "owner1", "POST",
      { ...stayInput, overnightStay: false })).status, 422);
    const staySlots = await call("/v1/sitter-slots", "owner1", "POST", {
      sitterId: input.sitterId, serviceName: "Overnight care", dates: [stayStart, staySecond],
      petCount: 1, overnightStay: true,
    });
    assert.equal(staySlots.status, 200);
    assert.ok((await staySlots.json() as { stay: { options: { checkIn: string; checkOut: string }[] } })
      .stay.options.some((option) => option.checkIn === "18:00" && option.checkOut === "09:00"));
    const stayResponse = await call("/v1/bookings", "owner1", "POST", stayInput);
    assert.equal(stayResponse.status, 201);
    const stayId = (await stayResponse.json() as { booking: { id: string } }).booking.id;
    await quoteAndApprove(stayId, "owner1");
    assert.equal((await call(`/v1/bookings/${stayId}/status`, "sitter", "PUT", { status: "accepted" })).status, 200);
    const stayEntries = scheduleEntries.get(stayId)!;
    assert.equal(stayEntries.length, 2);
    assert.equal(stayEntries[0].ends_at, stayEntries[1].starts_at);
    assert.equal(stayEntries[1].ends_at, new Date(`${checkoutDate}T09:00:00+08:00`).toISOString());
    assert.ok(occupancy.get(checkoutDate)?.has(stayId));
    profile.schedule.dates.push(staySecond);
    profile.schedule.dateRanges[staySecond] = { start: "09:00", end: "16:00", overnight: false };
    assert.equal((await call("/v1/bookings", "owner2", "POST", { ...input,
      dates: [staySecond], timePreference: "11:00" })).status, 409);
    const pricedDate = new Date(`${staySecond}T12:00:00Z`);
    pricedDate.setUTCDate(pricedDate.getUTCDate() + 10);
    const pricedDay = pricedDate.toISOString().slice(0, 10);
    profile.schedule.dates.push(pricedDay);
    profile.schedule.dateRanges[pricedDay] = { start: "08:00", end: "17:00", overnight: false };
    profile.listing.services.push({ name: "Drop-in visits", description: "Test visit",
      price: 350, unit: "visit", scheduling: { durationMinutes: 30,
        maxConcurrentAppointments: 3 } });
    savedEstimate = { providerId: sitterId, serviceId: catalogServiceId,
      catalogVersion: 1, dates: [pricedDay], duration: null, visitsPerDate: 1,
      pets: [{ id: savedPetId, weightKg: null }], totalCentavos: 35000,
      lines: [{ label: "Drop-in visits", amountCentavos: 35000 }] };
    const pricedInput = { ...input, dates: [pricedDay], serviceName: "Drop-in visits",
      selectedPetIndices: [0], catalogServiceId, estimateId: savedEstimateId };
    assert.equal((await call("/v1/bookings", "owner1", "POST", {
      ...pricedInput, catalogServiceId: undefined, estimateId: undefined })).status, 409);
    assert.equal((await call("/v1/bookings", "owner1", "POST", {
      ...pricedInput, estimateId: undefined })).status, 409);
    assert.equal((await call("/v1/bookings", "owner2", "POST", pricedInput)).status, 409);
    (savedEstimate as { pets: { weightKg: number | null }[] }).pets[0].weightKg = 10;
    assert.equal((await call("/v1/bookings", "owner1", "POST", pricedInput)).status, 409);
    (savedEstimate as { pets: { weightKg: number | null }[] }).pets[0].weightKg = null;
    (savedEstimate as { totalCentavos: number }).totalCentavos = 1;
    assert.equal((await call("/v1/bookings", "owner1", "POST", pricedInput)).status, 409);
    (savedEstimate as { totalCentavos: number }).totalCentavos = 35000;
    catalogVersion = 2;
    catalogPrice = 45000;
    assert.equal((await call("/v1/bookings", "owner1", "POST", pricedInput)).status, 409);
    (savedEstimate as { catalogVersion: number; totalCentavos: number;
      lines: { amountCentavos: number }[] }).catalogVersion = 2;
    (savedEstimate as { totalCentavos: number; lines: { amountCentavos: number }[] }).totalCentavos = 45000;
    (savedEstimate as { lines: { amountCentavos: number }[] }).lines[0].amountCentavos = 45000;
    const priced = await call("/v1/bookings", "owner1", "POST", {
      ...pricedInput, pricingSnapshot: { totalCentavos: 1 }, servicePrice: 1 });
    assert.equal(priced.status, 201);
    const pricedBooking = (await priced.json() as { booking: { pricingSnapshot: { totalCentavos: number };
      servicePrice: number } }).booking;
    assert.equal(pricedBooking.pricingSnapshot.totalCentavos, 45000);
    assert.equal(pricedBooking.servicePrice, 450);

    classification = "organization";
    bookingProfile = { ...profile, schedule: { mode: "none", dates: [], weekdays: [] }, listing: {
      ...profile.listing, longStayNights: 0, services: [{ name: "Dog Walking & Outings", description: "Group outings",
        price: 500, unit: "pet", scheduling: { durationMinutes: 60 } }],
    } };
    const organizationInput = { ...input, serviceName: "Dog Walking & Outings", dates: [date, laterDate],
      timePreference: "00:00", timePreferences: { [date]: "00:00", [laterDate]: "23:30" } };
    const unlisted = await call("/v1/bookings", "owner1", "POST", { ...organizationInput, serviceName: "Wedding Pet Handler" });
    assert.equal(unlisted.status, 422);
    const requested = await call("/v1/bookings", "owner1", "POST", organizationInput);
    assert.equal(requested.status, 201, await requested.clone().text());
    const { booking: request } = await requested.json() as { booking: { id: string; status: string; revision: string;
      requestedSchedule: { dates: string[]; timePreferences: Record<string, string> }; scheduleEntries: unknown[] } };
    assert.equal(request.status, "pending");
    assert.deepEqual(request.requestedSchedule.dates, organizationInput.dates);
    assert.deepEqual(request.requestedSchedule.timePreferences, organizationInput.timePreferences);
    assert.deepEqual(request.scheduleEntries, []);
    const quoteId = await issueQuote(request.id, "owner1");
    assert.equal((await call(`/v1/bookings/${request.id}/payment-info`, "owner1")).status, 404);
    assert.equal((await call(`/v1/bookings/${request.id}/quotes`, "owner2")).status, 404);
    assert.deepEqual(quoteAlerts.filter((item) => item.reference === request.id), [{ recipient: owner1, reference: request.id }]);
    assert.equal(emailPaths.get(`booking:${request.id}:quote:1`), `/bookings/status/${request.id}`);
    async function quoteState(token: string) {
      const listed = await (await call("/v1/bookings", token)).json() as { bookings: { id: string; ownerQuoteState?: string }[] };
      return listed.bookings.find((item) => item.id === request.id)?.ownerQuoteState;
    }
    assert.equal(await quoteState("owner1"), "review");
    assert.equal(await quoteState("sitter"), undefined);
    assert.notEqual(bookings.find((row) => row.id === request.id)?.revision, request.revision);
    assert.equal((await call(`/v1/bookings/${request.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    const approve = (id: string) => call(`/v1/bookings/${request.id}/quotes/${id}/respond`, "owner1", "POST", { action: "approved" });
    visible = false;
    assert.equal((await call(`/v1/bookings/${request.id}/quotes`, "owner1")).status, 200);
    assert.equal((await approve(quoteId)).status, 200);
    assert.equal((await call(`/v1/bookings/${request.id}/payment-info`, "owner1")).status, 200);
    visible = true;
    assert.equal(await quoteState("owner1"), "approved");
    const proposedSchedule = { dates: [laterDate], timePreference: "18:45", durationMinutes: 60 };
    const propose = (token: string, proposal = proposedSchedule) => call(`/v1/bookings/${request.id}/quotes/${quoteId}/respond`,
      token, "POST", { action: "revision_requested", note: "Please move the walk to the evening.", proposedSchedule: proposal });
    assert.equal((await propose("owner2")).status, 404);
    assert.equal((await propose("owner1", { ...proposedSchedule, dates: ["2020-01-01"] })).status, 422);
    assert.equal((await propose("owner1")).status, 200);
    assert.equal((await call(`/v1/bookings/${request.id}/payment-info`, "owner1")).status, 404);
    const sitterQuotes = await call(`/v1/bookings/${request.id}/quotes`, "sitter");
    const { responses } = await sitterQuotes.json() as { responses: { action: string; proposedSchedule: unknown }[] };
    assert.equal(responses.at(-1)?.action, "revision_requested");
    assert.deepEqual(responses.at(-1)?.proposedSchedule, proposedSchedule);
    assert.equal((await call(`/v1/bookings/${request.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    const revisedQuoteId = await issueQuote(request.id, "owner1", proposedSchedule);
    assert.equal((await call(`/v1/bookings/${request.id}/payment-info`, "owner1")).status, 404);
    assert.equal(await quoteState("owner1"), "review");
    assert.equal((await approve(quoteId)).status, 409);
    assert.equal((await call(`/v1/bookings/${request.id}/status`, "sitter", "PUT", { status: "accepted" })).status, 409);
    assert.equal((await approve(revisedQuoteId)).status, 200);
    assert.equal((await call(`/v1/bookings/${request.id}/payment-info`, "owner1")).status, 200);
    const accepted = await call(`/v1/bookings/${request.id}/status`, "sitter", "PUT", { status: "accepted" });
    assert.equal(accepted.status, 200, await accepted.clone().text());
    const confirmed = await accepted.json() as { booking: { status: string; scheduleConfirmed: boolean;
      requestedSchedule: typeof request.requestedSchedule;
      scheduleEntries: { date: string; startsAt: string; rateUnit: string; serviceName: string }[];
      acceptedQuotation: { quoteId: string } } };
    assert.equal(confirmed.booking.status, "accepted");
    assert.equal(confirmed.booking.scheduleConfirmed, true);
    assert.equal(emailPaths.get(`booking:${request.id}:status:accepted`), `/bookings/receipt/${request.id}`);
    assert.equal(quoteAlerts.filter((item) => item.reference === request.id && item.recipient === owner1).length, 2);
    assert.equal(confirmed.booking.acceptedQuotation.quoteId, revisedQuoteId);
    assert.deepEqual(confirmed.booking.requestedSchedule, request.requestedSchedule);
    assert.deepEqual(confirmed.booking.scheduleEntries.map((entry) => [entry.date, entry.startsAt, entry.serviceName, entry.rateUnit]),
      [[laterDate, new Date(`${laterDate}T18:45:00+08:00`).toISOString(), "Dog Walking & Outings", "pet"]]);
    classification = "independent";
    bookingProfile = profile;
    visible = false;
    assert.equal((await call("/v1/bookings", "sitter")).status, 200);
    assert.equal((await call("/v1/bookings", "owner1")).status, 200);
    assert.equal((await call("/v1/bookings", "owner1", "POST", input)).status, 404);
    assert.equal((await call("/v1/sitter-slots", "owner1", "POST", {
      sitterId: input.sitterId, serviceName: input.serviceName, dates: input.dates,
      petCount: 1,
    })).status, 404);
    assert.ok(queries.includes("BEGIN"));
    assert.ok(queries.includes("COMMIT"));
    assert.ok(queries.includes("ROLLBACK"));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
