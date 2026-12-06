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
    if (sql.includes("join lateral") && sql.includes("petsy_provider_public_eligible")) {
      const catalog = catalogs.get(values?.[0] as string);
      return { rows: catalog && values?.[0] === sitterId ? [{ catalog, profile: validSitter,
        provider_classification: "independent" }] : [] };
    }
    if (sql.includes("join public.petsy_sitter_profiles"))
      return { rows: values?.[0] === sitterId ? [{ id: sitterId }] : [] };
    if (sql.includes("select version, catalog from public.petsy_provider_catalog_versions")) {
      const catalog = catalogs.get(values?.[0] as string);
      return { rows: catalog ? [{ version: catalog.version, catalog }] : [] };
    }
    if (sql.includes("insert into public.petsy_provider_catalog_versions")) {
      assert.equal(values?.[0], sitterId);
      catalogs.set(sitterId, JSON.parse(values?.[2] as string) as ProviderCatalog);
      return { rows: [] };
    }
    return { rows: [] };
  };
  const pool = { query, connect: async () => ({ query, release: () => undefined }) } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => {
    const id = ({ sitter: sitterId, other: otherId, owner: ownerId, admin: adminId } as Record<string, string>)[token];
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
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(fixture))).status, 200);
    assert.equal(catalogs.get(sitterId)?.providerId, sitterId);
    assert.equal(catalogs.get(sitterId)?.version, 1);
    assert.equal(catalogs.get(sitterId)?.source, "authorized");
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
    const anonymousCatalog = await fetch(`${base}/v1/sitters/sitter-${sitterId}/catalog`);
    assert.equal(anonymousCatalog.status, 200);
    assert.deepEqual((await anonymousCatalog.json() as { catalog: { services: unknown[];
      addOns: unknown[] } }).catalog.services, []);
    const published = structuredClone(fixture);
    published.services[0].active = true;
    published.services[0].chargeBasis = ["pet"];
    assert.equal((await request("/v1/me/sitter/catalog", "sitter", "PUT", body(published, 2))).status, 200);
    const visible = await (await fetch(`${base}/v1/sitters/sitter-${sitterId}/catalog`)).json() as {
      catalog: { services: { id: string; bookingAvailable: boolean }[]; addOns: unknown[] } };
    assert.deepEqual(visible.catalog.services.map((service) => service.id), [published.services[0].id]);
    assert.equal(visible.catalog.services[0].bookingAvailable, false);
    assert.equal("chargeBasis" in visible.catalog.services[0], false);
    assert.equal("sizeSurcharges" in visible.catalog.services[0], false);
    assert.deepEqual(visible.catalog.addOns, []);
    assert.equal((await fetch(`${base}/v1/sitters/sitter-${otherId}/catalog`)).status, 404);
    assert.equal(queries.some((sql) => sql.includes("petsy_bookings") && !sql.includes("to_regclass")), false);
  } finally { server.close(); }
});
