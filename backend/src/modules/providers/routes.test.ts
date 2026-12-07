import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";

const ids = {
  owner: "11111111-1111-4111-8111-111111111111",
  business: "22222222-2222-4222-8222-222222222222",
  organization: "33333333-3333-4333-8333-333333333333",
  independent: "44444444-4444-4444-8444-444444444444",
};
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("provider applications stay role-bound, lock reviews, and allow eligible approved organization profile edits", async () => {
  const applications = new Map<string, { id: string; application_status: string;
    submitted_information: Record<string, unknown>; submitted_at: Date | null; updated_at: Date }>();
  let organizationProfile: Record<string, unknown> = {};
  const independentProfile = { name: "Test Independent Sitter", address: "123 Test Street",
    description: "I provide careful pet sitting in the pilot area." };
  let organizationOperational = false;
  let sequence = 0;
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: Record<string, unknown>[] }> => {
    const accountId = values[0] as string;
    if (sql.includes("select active_role, migration_resolution_required")) return { rows: [{
      active_role: accountId === ids.owner ? "pet_owner" : accountId === ids.business ? "pet_business_owner" : "pet_sitter",
      migration_resolution_required: false,
    }] };
    if (sql.includes("petsy_provider_workspace_eligible")) return { rows: [{ eligible: organizationOperational }] };
    if (sql.includes("from public.petsy_sitter_profiles") && sql.includes("provider_classification"))
      return { rows: accountId === ids.organization ? [{ provider_classification: "organization", profile: organizationProfile }]
        : accountId === ids.independent ? [{ provider_classification: "independent", profile: independentProfile }] : [] };
    if (sql.includes("select profile as information from public.petsy_sitter_profiles"))
      return { rows: [{ information: accountId === ids.independent ? independentProfile : organizationProfile }] };
    if (sql.includes("jsonb_build_object") && sql.includes("from public.petsy_businesses"))
      return { rows: [{ information: { name: "Example Business", address: "123 Test Street" } }] };
    if (sql.includes("select name, description, address, image_paths")) return { rows: [{
      name: "Example Business", description: "An established pet business.", address: "123 Test Street",
      image_paths: [], logo_path: null, services: [{ id: "service-1", name: "Grooming", description: "Gentle grooming" }],
    }] };
    if (sql.includes("select id from public.petsy_accounts")) return { rows: [{ id: accountId }] };
    if (sql.includes("from public.petsy_provider_applications") && sql.includes("where applicant_id")) {
      const application = applications.get(accountId);
      return { rows: application ? [{ ...application }] : [] };
    }
    if (sql.includes("insert into public.petsy_provider_applications")) {
      const application = { id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(++sequence).padStart(12, "0")}`,
        application_status: "draft", submitted_information: {}, submitted_at: null, updated_at: new Date() };
      applications.set(accountId, application);
      return { rows: [{ ...application }] };
    }
    if (sql.includes("update public.petsy_sitter_profiles")) {
      if (accountId !== ids.organization) return { rows: [] };
      organizationProfile = JSON.parse(values[1] as string) as Record<string, unknown>;
      return { rows: [{ account_id: accountId }] };
    }
    if (sql.includes("update public.petsy_provider_applications")) {
      const application = applications.get(accountId) ?? [...applications.values()].find((item) => item.id === accountId);
      if (!application) return { rows: [] };
      application.application_status = "submitted";
      application.submitted_information = JSON.parse(values[1] as string) as Record<string, unknown>;
      application.submitted_at = new Date();
      return { rows: [{ ...application }] };
    }
    return { rows: [] };
  };
  const client = { query, release() {} } as unknown as pg.PoolClient;
  const pool = { query, connect: async () => client } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({ data: { user: { id: token } }, error: null }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/me`;
  const call = (id: string, path: string, method = "GET", body?: unknown) => fetch(`${base}${path}`, {
    method, headers: { Authorization: `Bearer ${id}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  try {
    assert.equal((await call(ids.owner, "/provider-application")).status, 403);
    assert.equal((await call(ids.owner, "/provider-application", "POST")).status, 403);
    assert.equal((await call(ids.business, "/provider-application", "POST")).status, 201);
    assert.equal((await call(ids.business, "/provider-application", "POST")).status, 200);
    assert.equal(applications.size, 1);
    assert.equal((await call(ids.business, "/provider-application/submit", "PUT")).status, 200);
    assert.equal(applications.get(ids.business)?.application_status, "submitted");
    assert.equal(applications.get(ids.business)?.submitted_information.name, "Example Business");
    assert.equal((await call(ids.business, "/provider-application/submit", "PUT")).status, 409);

    assert.equal((await call(ids.organization, "/provider-application", "POST")).status, 201);
    assert.equal((await call(ids.organization, "/provider-application/submit", "PUT")).status, 422);
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", { name: "Draft Care" })).status, 200);
    assert.equal(organizationProfile.name, "Draft Care");
    assert.equal((await call(ids.organization, "/provider-application/submit", "PUT")).status, 422);
    const details = { name: "Test Pet Care Organization", address: "123 Test Street",
      description: "A mock organization providing pet sitting care.",
      representativeName: "Test Representative", contactEmail: "contact@example.test",
      coverage: "Test service area", petTypes: ["Dogs", "Cats"],
      services: [{ name: "Pet visits", description: "Scheduled visits for pets." }] };
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", {
      ...details, contactEmail: "invalid-email",
    })).status, 422);
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", {
      ...details, photoPath: `sitter/${ids.owner}/other.jpg`,
    })).status, 422);
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", {
      ...details, services: [...details.services, { ...details.services[0], name: "pet visits" }],
    })).status, 422);
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", details)).status, 200);
    assert.deepEqual(organizationProfile.services, details.services);
    assert.equal((await call(ids.organization, "/provider-application/submit", "PUT")).status, 200);
    assert.equal(applications.get(ids.organization)?.submitted_information.name, "Test Pet Care Organization");
    assert.equal(applications.get(ids.organization)?.submitted_information.representativeName, "Test Representative");
    applications.get(ids.organization)!.application_status = "under_review";
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", details)).status, 409);
    applications.get(ids.organization)!.application_status = "changes_requested";
    const corrected = { ...details, description: "An organization providing pet sitting care across Naga City." };
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", corrected)).status, 200);
    assert.equal((await call(ids.organization, "/provider-application/submit", "PUT")).status, 200);
    assert.equal(applications.get(ids.organization)?.submitted_information.description, corrected.description);
    applications.get(ids.organization)!.application_status = "approved";
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", details)).status, 403);
    organizationOperational = true;
    assert.equal((await call(ids.organization, "/provider-organization", "PUT", details)).status, 200);
    assert.equal(applications.get(ids.organization)?.submitted_information.description, corrected.description);
    assert.equal((await call(ids.owner, "/provider-organization", "PUT", details)).status, 403);
    assert.equal((await call(ids.independent, "/provider-application", "POST")).status, 201);
    assert.equal((await call(ids.independent, "/provider-organization", "PUT", details)).status, 403);
    assert.equal((await call(ids.independent, "/provider-application/submit", "PUT")).status, 200);
    assert.equal(applications.get(ids.independent)?.submitted_information.name, independentProfile.name);
    assert.equal("listing" in applications.get(ids.independent)!.submitted_information, false);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
