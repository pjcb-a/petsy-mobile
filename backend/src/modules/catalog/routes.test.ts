import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";
import { petNannyCatalogFixture } from "../../testing/pet-nanny-catalog-fixture.js";
import { validSitter } from "../../testing/sitter-fixture.js";
import type { ProviderCatalog } from "./model.js";

const sitterId = "b22576f1-0371-45a8-865e-829ee990174e";
const organizationId = "a22576f1-0371-45a8-865e-829ee990174e";
const otherId = "c33576f1-0371-45a8-865e-829ee990174e";
const ownerId = "d33576f1-0371-45a8-865e-829ee990174e";
const adminId = "e33576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("provider catalog versions stay owner-scoped, validated, and inactive bookings stay untouched", async () => {
  const catalogs = new Map<string, ProviderCatalog>();
  const history: ProviderCatalog[] = [];
  const changedServices: string[][] = [];
  const queries: string[] = [];
  const query = async (sql: string, values?: unknown[]) => {
    queries.push(sql);
    if (sql.includes("select active_role, migration_resolution_required")) {
      const id = values?.[0];
      return { rows: [{ active_role: id === ownerId ? "pet_owner" : id === adminId ? "admin" : "pet_sitter",
        migration_resolution_required: false }] };
    }
    if (sql.includes("petsy_provider_workspace_eligible"))
      return { rows: [{ eligible: values?.[0] !== otherId }] };
    if (sql.includes("join lateral") && sql.includes("petsy_provider_listing_eligible")) {
      const catalog = catalogs.get(values?.[0] as string);
      return { rows: catalog && (values?.[0] === sitterId || values?.[0] === organizationId)
        ? [{ catalog, profile: values?.[0] === sitterId ? validSitter : {
          name: "Pilot Organization", address: "123 Test Street",
          description: "A pilot pet care organization." },
          provider_classification: values?.[0] === sitterId ? "independent" : "organization" }] : [] };
    }
    if (sql.includes("join public.petsy_sitter_profiles"))
      return { rows: values?.[0] === sitterId || values?.[0] === organizationId
        ? [{ id: values?.[0] }] : [] };
    if (sql.includes("select version, catalog from public.petsy_provider_catalog_versions")) {
      const catalog = catalogs.get(values?.[0] as string);
      return { rows: catalog ? [{ version: catalog.version, catalog }] : [] };
    }
    if (sql.includes("insert into public.petsy_provider_catalog_versions")) {
      assert.ok(values?.[0] === sitterId || values?.[0] === organizationId);
      assert.match(sql, /changed_service_ids/);
      const saved = JSON.parse(values?.[2] as string) as ProviderCatalog;
      catalogs.set(values?.[0] as string, saved);
      if (values?.[0] === sitterId) {
        history.push(structuredClone(saved));
        changedServices.push(values?.[3] as string[]);
      }
      return { rows: [] };
    }
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => {
    const id = ({ sitter: sitterId, organization: organizationId,
      other: otherId, owner: ownerId, admin: adminId } as Record<string, string>)[token];
    return { data: { user: id ? { id } : null }, error: id ? null : new Error("Invalid") };
  } } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request = (path: string, token: string, method = "GET", body?: unknown) => fetch(`${base}${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const body = (catalog: ProviderCatalog, expectedVersion = 0) => ({ expectedVersion,
    catalog: { services: catalog.services, sizePolicies: catalog.sizePolicies, addOns: catalog.addOns } });
  try {
    assert.equal((await request("/v1/me/sitter/catalog", "owner")).status, 403);
    assert.equal((await request("/v1/me/sitter/catalog", "other")).status, 403);
    assert.deepEqual(await (await request("/v1/me/sitter/catalog", "sitter")).json(), { catalog: null });
    const idResponse = await request("/v1/me/sitter/catalog/id", "sitter", "POST");
    assert.match((await idResponse.json() as { id: string }).id, /^[0-9a-f-]{36}$/);
    assert.equal((await request("/v1/me/sitter/catalog/id", "owner", "POST")).status, 403);
    const fixture = structuredClone(petNannyCatalogFixture);
    assert.equal((await request("/v1/me/sitter/catalog", "admin", "PUT", body(fixture))).status, 403);
    const legacyPayload = structuredClone(fixture);
    delete legacyPayload.services[0].additionalPetFee;
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(legacyPayload))).status, 200);
    assert.equal(catalogs.get(sitterId)?.providerId, sitterId);
    assert.equal(catalogs.get(sitterId)?.version, 1);
    assert.equal(catalogs.get(sitterId)?.source, "authorized");
    assert.deepEqual(catalogs.get(sitterId)?.services[0].additionalPetFee, { state: "unconfigured" });
    assert.deepEqual(changedServices[0], fixture.services.map((service) => service.id).sort());
    assert.equal((await request(`/v1/admin/provider-catalog/${sitterId}`, "owner")).status, 403);
    const adminRead = await request(`/v1/admin/provider-catalog/${sitterId}`, "admin");
    assert.equal((await adminRead.json() as { catalog: ProviderCatalog }).catalog.version, 1);
    fixture.services[0].description = "Changed in a later immutable version.";
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(fixture))).status, 409);
    const foreignImage = structuredClone(fixture);
    foreignImage.services[0].imagePaths = [`sitter/${otherId}/1234567890.jpg`];
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(foreignImage, 1))).status, 422);
    const changedBands = structuredClone(fixture);
    changedBands.sizePolicies[0].bands[0].maxKg = 11;
    changedBands.sizePolicies[0].bands[1].minKg = 11;
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(changedBands, 1))).status, 422);
    const incomplete = structuredClone(fixture);
    incomplete.services[0].active = true;
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(incomplete, 1))).status, 422);
    fixture.services.push({ ...structuredClone(fixture.services[0]),
      id: "00000000-0000-4000-8000-000000008888", name: "New dog care",
      description: "New configurable care service.", advertisedPrice: null, active: false });
    fixture.addOns[0].serviceIds = [fixture.services.at(-1)!.id];
    fixture.services[0].petTypes = ["Dog"];
    fixture.services[0].sizeSurcharges = [{ policyId: fixture.sizePolicies[0].id,
      bandLabel: "Small", state: "configured", method: "fixed_amount",
      amountCentavos: 0, billingBasis: ["pet"] }];
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(fixture, 1))).status, 200);
    assert.equal(catalogs.get(sitterId)?.version, 2);
    assert.equal(catalogs.get(sitterId)?.services.length, 6);
    assert.equal(catalogs.get(sitterId)?.addOns[0].serviceIds[0], fixture.services.at(-1)!.id);
    assert.ok(changedServices[1].includes(fixture.services[0].id));
    assert.ok(changedServices[1].includes(fixture.services.at(-1)!.id));
    const anonymousCatalog = await fetch(`${base}/v1/sitters/sitter-${sitterId}/catalog`);
    assert.equal(anonymousCatalog.status, 200);
    assert.deepEqual((await anonymousCatalog.json() as { catalog: { services: unknown[];
      addOns: unknown[] } }).catalog.services, []);
    const published = structuredClone(fixture);
    published.services[0].active = true;
    published.services[0].chargeBasis = ["pet"];
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(published, 2))).status, 200);
    const visible = await (await fetch(`${base}/v1/sitters/sitter-${sitterId}/catalog`)).json() as {
      catalog: { services: { id: string; bookingAvailable: boolean;
        sizeSurcharges: unknown[]; additionalPetFee: { state: string } }[]; addOns: unknown[] } };
    assert.deepEqual(visible.catalog.services.map((service) => service.id), [published.services[0].id]);
    assert.equal(visible.catalog.services[0].bookingAvailable, false);
    assert.equal("chargeBasis" in visible.catalog.services[0], false);
    assert.deepEqual(visible.catalog.services[0].sizeSurcharges,
      published.services[0].sizeSurcharges);
    assert.deepEqual(visible.catalog.services[0].additionalPetFee,
      published.services[0].additionalPetFee);
    assert.deepEqual(visible.catalog.addOns, []);
    const repriced = structuredClone(published);
    // Hypothetical test rate: this is not an approved Pet Nanny price.
    repriced.services[0].advertisedPrice = { method: "fixed", amountCentavos: 60000 };
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(repriced, 3))).status, 200);
    assert.equal(catalogs.get(sitterId)?.version, 4);
    assert.deepEqual(changedServices[3], [repriced.services[0].id]);
    assert.equal((history[2].services[0].advertisedPrice as { amountCentavos: number }).amountCentavos, 50000);
    assert.equal((history[3].services[0].advertisedPrice as { amountCentavos: number }).amountCentavos, 60000);
    const effective = await (await fetch(`${base}/v1/sitters/sitter-${sitterId}/catalog`)).json() as {
      catalog: { version: number; services: { advertisedPrice: { amountCentavos: number } }[] } };
    assert.equal(effective.catalog.version, 4);
    assert.equal(effective.catalog.services[0].advertisedPrice.amountCentavos, 60000);
    const extraPetPolicy = structuredClone(repriced);
    extraPetPolicy.services[0].additionalPetFee = { state: "configured", method: "fixed_amount",
      amountCentavos: 0, billingBasis: ["pet"], petTypes: ["Dog"] };
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(extraPetPolicy, 4))).status, 200);
    assert.equal(catalogs.get(sitterId)?.version, 5);
    assert.deepEqual(changedServices[4], [extraPetPolicy.services[0].id]);
    const invalidExtra = structuredClone(extraPetPolicy);
    invalidExtra.services[0].additionalPetFee = { state: "configured", method: "fixed_amount",
      amountCentavos: -1, billingBasis: ["pet"], petTypes: ["Dog"] };
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(invalidExtra, 5))).status, 422);
    assert.equal(catalogs.get(sitterId)?.version, 5);
    const organizationCatalog = { ...published, providerId: organizationId, version: 1 };
    assert.equal((await request("/v1/me/sitter/catalog", "organization", "PUT", body(organizationCatalog))).status, 200);
    assert.equal(catalogs.get(organizationId)?.providerId, organizationId);
    assert.equal(catalogs.get(organizationId)?.version, 1);
    const organizationPublic = await fetch(`${base}/v1/sitters/sitter-${organizationId}/catalog`);
    assert.equal(organizationPublic.status, 200);
    const organizationResult = await organizationPublic.json() as { catalog: {
      services: { bookingAvailable: boolean }[] } };
    assert.equal(organizationResult.catalog.services.length, 1);
    assert.equal(organizationResult.catalog.services[0].bookingAvailable, false);
    assert.equal((await fetch(`${base}/v1/sitters/sitter-${otherId}/catalog`)).status, 404);
    assert.equal(queries.some((sql) => sql.includes("petsy_bookings") && !sql.includes("to_regclass")), false);
  } finally { server.close(); }
});
