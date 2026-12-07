import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";
import type { ProviderCatalog } from "./model.js";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ownerId = id(1), otherOwnerId = id(2), sitterId = id(3), petId = id(4);
const serviceId = id(5), estimateId = id(6);
const catalog: ProviderCatalog = {
  providerId: sitterId, version: 1, source: "authorized", currency: "PHP",
  sizePolicies: [], addOns: [], services: [{ id: serviceId, name: "Hypothetical visit",
    description: "Test-only care.", imagePaths: [], petTypes: ["Dog"], active: true,
    durationOptions: [], durationPrices: [], advertisedPrice: { method: "fixed", amountCentavos: 12345 },
    advertisedBasis: ["visit"], chargeBasis: ["visit"], coverageRestriction: null,
    sizeSurcharges: [], requireNondecreasingSizeFees: false }],
};
const config: BackendConfig = { databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example", port: 3001,
  corsOrigins: ["http://localhost:8082"] };

test("owner estimate API checks role, pet ownership, provider eligibility, and immutable owner-scoped reads", async () => {
  let eligible = true;
  let petOwner = ownerId;
  let stored: unknown = null;
  let insertCount = 0;
  let currentCatalog = structuredClone(catalog);
  const query = async (sql: string, values?: unknown[]) => {
    if (sql.includes("select active_role, migration_resolution_required"))
      return { rows: [{ active_role: values?.[0] === sitterId ? "pet_sitter" : "pet_owner",
        migration_resolution_required: false }] };
    if (sql.includes("join public.petsy_sitter_profiles")) return { rows: [{ eligible }] };
    if (sql.includes("select id, position, profile from public.petsy_pets"))
      return { rows: values?.[0] === ownerId ? [{ id: petId, position: 0,
        profile: { petType: "Dog", weightKg: 12.5 } }] : [] };
    if (sql.includes("select id, profile from public.petsy_pets"))
      return { rows: values?.[0] === petOwner ? [{ id: petId,
        profile: { petType: "Dog", weightKg: 12.5 } }] : [] };
    if (sql.includes("select catalog from public.petsy_provider_catalog_versions"))
      return { rows: [{ catalog: currentCatalog }] };
    if (sql.includes("insert into public.petsy_provider_price_estimates")) {
      assert.equal(values?.[0], ownerId);
      insertCount++;
      stored = JSON.parse(values?.[4] as string);
      return { rows: [{ id: estimateId }] };
    }
    if (sql.includes("select id, snapshot from public.petsy_provider_price_estimates"))
      return { rows: values?.[1] === ownerId && stored ? [{ id: estimateId, snapshot: stored }] : [] };
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => {
    const userId = ({ owner: ownerId, other: otherOwnerId, sitter: sitterId } as Record<string, string>)[token];
    return { data: { user: userId ? { id: userId } : null },
      error: userId ? null : new Error("Invalid") };
  } } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const send = (path: string, token: string, body?: unknown) => fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const input = { providerId: sitterId, serviceId, petIds: [petId],
    dates: ["2099-01-01", "2099-01-02"], duration: null, visitsPerDate: 2, addOns: [] };
  try {
    const petList = await send("/v1/me/owner/estimate-pets", "owner");
    assert.deepEqual((await petList.json() as { pets: unknown[] }).pets,
      [{ id: petId, position: 0, petType: "Dog", weightKg: 12.5, sizeCategory: null }]);
    assert.equal((await send("/v1/me/owner/estimate-pets", "sitter")).status, 403);
    assert.equal((await send("/v1/me/owner/estimate", "sitter", input)).status, 403);
    assert.equal((await send("/v1/me/owner/estimate", "owner", { ...input,
      totalCentavos: 1 })).status, 422);
    petOwner = otherOwnerId;
    assert.equal((await send("/v1/me/owner/estimate", "owner", input)).status, 403);
    petOwner = ownerId;
    eligible = false;
    assert.equal((await send("/v1/me/owner/estimate", "owner", input)).status, 404);
    eligible = true;
    const preview = await send("/v1/me/owner/estimate", "owner", { ...input, persist: false });
    assert.equal((await preview.json() as { estimateId: string | null }).estimateId, null);
    assert.equal(insertCount, 0);
    const created = await send("/v1/me/owner/estimate", "owner", input);
    assert.equal(created.status, 200);
    const result = await created.json() as { status: string; estimateId: string;
      snapshot: { totalCentavos: number; pets: { weightKg: number }[] } };
    assert.equal(result.status, "estimate");
    assert.equal(result.estimateId, estimateId);
    assert.equal(result.snapshot.totalCentavos, 49380);
    assert.equal(result.snapshot.pets[0].weightKg, 12.5);
    assert.equal(insertCount, 1);
    assert.equal((await send(`/v1/me/owner/estimates/${estimateId}`, "other")).status, 404);
    const read = await send(`/v1/me/owner/estimates/${estimateId}`, "owner");
    assert.equal(read.status, 200);
    assert.deepEqual((await read.json() as { snapshot: unknown }).snapshot, stored);
    const originalSnapshot = structuredClone(stored);
    currentCatalog = { ...currentCatalog, version: 2,
      services: currentCatalog.services.map((service) => ({ ...service,
        advertisedPrice: { method: "fixed", amountCentavos: 15000 } })) };
    const changed = await (await send("/v1/me/owner/estimate", "owner",
      { ...input, persist: false })).json() as { snapshot: { catalogVersion: number;
        totalCentavos: number } };
    assert.equal(changed.snapshot.catalogVersion, 2);
    assert.equal(changed.snapshot.totalCentavos, 60000);
    assert.equal(insertCount, 1);
    assert.deepEqual((await (await send(`/v1/me/owner/estimates/${estimateId}`, "owner"))
      .json() as { snapshot: unknown }).snapshot, originalSnapshot);
  } finally { server.close(); }
});
