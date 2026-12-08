import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";
import { validSitter } from "../../testing/sitter-fixture.js";
import { petNannyCatalogFixture } from "../../testing/pet-nanny-catalog-fixture.js";

const sitterId = "b22576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("sitter route saves only for the verified sitter account and returns directory IDs", async () => {
  const writes: unknown[][] = [];
  let booked = false;
  let draftProfile = true;
  let applicationStatus = "draft";
  let savedDraft: Record<string, unknown> = {};
  let savedSitter: unknown = validSitter;
  const testPaymentInfo = { bankName: "Test Bank", bankAccountNumber: "000000000000",
    bankAccountName: "Test Account", gcashNumber: "+639000000000", gcashAccountName: "Test Account",
    depositInstruction: "Test deposit instruction.", finalBalanceInstruction: "Test balance instruction." };
  let effectiveCentavos = 50000; // Hypothetical test rate, not a production provider price.
  const query = async (sql: string, values?: unknown[]) => {
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: [{ active_role: values?.[0] === sitterId ? "pet_sitter" : "pet_owner", migration_resolution_required: false }] };
    if (sql.includes("from public.petsy_booking_occupancy")) return { rows: booked ? [{ care_date: "2026-11-02" }] : [] };
    if (sql.includes("from public.petsy_provider_applications"))
      return { rows: [{ application_status: applicationStatus }] };
    if (sql.includes("update public.petsy_sitter_profiles")) {
      if (values?.[0] !== sitterId) return { rows: [] };
      savedDraft = { ...savedDraft, ...JSON.parse(values[1] as string) as Record<string, unknown> };
      return { rows: [{ profile: savedDraft }] };
    }
    if (sql.includes("insert into public.petsy_sitter_profiles")) {
      writes.push(values ?? []);
      draftProfile = false;
      if (values?.[0] === sitterId) savedSitter = JSON.parse(String(values[1]));
      return { rows: values?.[0] === sitterId ? [{ account_id: sitterId,
        profile: savedSitter as Record<string, unknown> }] : [] };
    }
    if (sql.includes("from public.petsy_sitter_profiles") && sql.includes("petsy_provider_listing_eligible"))
      return { rows: [{ account_id: sitterId, profile: { ...validSitter, contactEmail: "private@example.test", paymentInfo: testPaymentInfo },
        provider_classification: "independent", verification_status: "verified",
        partnership_status: "non_partner",
        catalog: { ...petNannyCatalogFixture, providerId: sitterId, source: "authorized",
          services: petNannyCatalogFixture.services.map((service, index) => index === 0
            ? { ...service, active: true, petTypes: ["Dog"], chargeBasis: ["pet"],
              advertisedPrice: { method: "fixed", amountCentavos: effectiveCentavos } }
            : service) } }] };
    if (sql.includes("from public.petsy_sitter_profiles where account_id"))
      return { rows: values?.[0] === sitterId ? [{ account_id: sitterId,
        profile: draftProfile && sql.includes("for update") ? {} : savedSitter }] : [] };
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "sitter" ? { id: sitterId } : token === "owner" ? { id: "c33576f1-0371-45a8-865e-829ee990174e" } : null },
    error: token === "sitter" || token === "owner" ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const draftBody = { name: "Pilot Sitter", address: "123 Test Street",
      description: "I provide thoughtful care for cats and dogs." };
    const saveDraft = (token: string, body: unknown) => fetch(`${base}/v1/me/sitter/draft`, {
      method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal((await saveDraft("owner", draftBody)).status, 403);
    assert.equal((await saveDraft("sitter", { ...draftBody, contactEmail: "invalid" })).status, 422);
    assert.equal((await saveDraft("sitter", draftBody)).status, 200);
    assert.equal(savedDraft.name, draftBody.name);
    applicationStatus = "under_review";
    assert.equal((await saveDraft("sitter", { ...draftBody, name: "Changed" })).status, 409);
    assert.equal(savedDraft.name, draftBody.name);
    const anonymous = await fetch(`${base}/v1/sitters`);
    assert.equal(anonymous.status, 200);
    const publicProfile = await anonymous.json() as { sitters: { profile: { address: string };
      catalogServices: { name: string; petTypes: string[] }[];
      advertisedRate: { price: { amountCentavos: number } } }[] };
    assert.equal(publicProfile.sitters[0].profile.address, "Naga City");
    assert.equal("contactEmail" in publicProfile.sitters[0].profile, false);
    assert.equal("paymentInfo" in publicProfile.sitters[0].profile, false);
    assert.equal(publicProfile.sitters[0].advertisedRate.price.amountCentavos, 50000);
    assert.deepEqual(publicProfile.sitters[0].catalogServices,
      [{ name: petNannyCatalogFixture.services[0].name, petTypes: ["Dog"] }]);
    effectiveCentavos = 60000;
    const repricedDirectory = await (await fetch(`${base}/v1/sitters`)).json() as typeof publicProfile;
    assert.equal(repricedDirectory.sitters[0].advertisedRate.price.amountCentavos, 60000);
    const invalid = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Incomplete" }) });
    assert.equal(invalid.status, 422);
    assert.equal(writes.length, 0);
    const otherPhoto = "sitter/c33576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg";
    const wrongPhoto = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, photoPath: otherPhoto }) });
    assert.equal(wrongPhoto.status, 422);
    const wrongRole = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
      body: JSON.stringify(validSitter) });
    assert.equal(wrongRole.status, 403);
    const saved = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify(validSitter) });
    assert.equal(saved.status, 200);
    const ownPhoto = `sitter/${sitterId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`;
    const savedPhoto = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, photoPath: ownPhoto }) });
    assert.equal(savedPhoto.status, 200);
    assert.equal(JSON.parse(writes.at(-1)?.[1] as string).photoPath, ownPhoto);
    const weeklyWindows = { "1": [
      { start: "08:00", end: "11:00", overnight: false },
      { start: "13:00", end: "17:00", overnight: false },
    ] };
    const savedHours = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, schedule: { ...validSitter.schedule, weeklyWindows } }) });
    assert.equal(savedHours.status, 200);
    assert.deepEqual(JSON.parse(writes.at(-1)?.[1] as string).schedule.weeklyWindows, weeklyWindows);
    assert.equal(writes[0]?.[0], sitterId);
    booked = true;
    const scheduleChange = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, schedule: { ...validSitter.schedule,
        weeklyRanges: { ...validSitter.schedule.weeklyRanges,
          "1": { start: "09:00", end: "17:00", overnight: false } } } }) });
    assert.equal(scheduleChange.status, 409);
    const serviceChange = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, schedule: { ...validSitter.schedule, weeklyWindows }, listing: { ...validSitter.listing,
        services: [{ ...validSitter.listing.services[0], price: 450,
          scheduling: { durationMinutes: 120 } }],
      } }) });
    assert.equal(serviceChange.status, 200);
    assert.deepEqual(JSON.parse(writes.at(-1)?.[1] as string).listing.services[0].scheduling,
      { durationMinutes: 120 });
    const textChange = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, schedule: { ...validSitter.schedule, weeklyWindows },
        listing: { ...validSitter.listing, services: [{ ...validSitter.listing.services[0], price: 450,
          scheduling: { durationMinutes: 120 } }] },
        description: "I care for pets at home and on walks every weekend." }) });
    assert.equal(textChange.status, 200);
    const savedPaymentInfo = await fetch(`${base}/v1/me/sitter`, { method: "PUT",
      headers: { Authorization: "Bearer sitter", "Content-Type": "application/json" },
      body: JSON.stringify({ ...validSitter, schedule: { ...validSitter.schedule, weeklyWindows },
        listing: { ...validSitter.listing, services: [{ ...validSitter.listing.services[0], price: 450,
          scheduling: { durationMinutes: 120 } }] }, paymentInfo: testPaymentInfo }) });
    assert.equal(savedPaymentInfo.status, 200);
    assert.deepEqual(JSON.parse(writes.at(-1)?.[1] as string).paymentInfo, testPaymentInfo);
    const own = await fetch(`${base}/v1/me/sitter`, { headers: { Authorization: "Bearer sitter" } });
    assert.deepEqual((await own.json() as { sitter: { paymentInfo: unknown } }).sitter.paymentInfo, testPaymentInfo);
    const other = await fetch(`${base}/v1/me/sitter`, { headers: { Authorization: "Bearer owner" } });
    assert.equal(other.status, 403);
    const directory = await fetch(`${base}/v1/sitters`, { headers: { Authorization: "Bearer owner" } });
    assert.equal(directory.status, 200);
    const data = await directory.json() as { sitters: { id: string;
      providerClassification: string; verificationStatus: string; partnershipStatus: string }[] };
    assert.deepEqual(data.sitters.map((item) => item.id), [`sitter-${sitterId}`]);
    assert.deepEqual(data.sitters.map(({ providerClassification, verificationStatus, partnershipStatus }) =>
      ({ providerClassification, verificationStatus, partnershipStatus })), [
      { providerClassification: "independent", verificationStatus: "verified", partnershipStatus: "non_partner" },
    ]);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
