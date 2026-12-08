import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";

const applicationId = "11111111-1111-4111-8111-111111111111";
const providerId = "22222222-2222-4222-8222-222222222222";
const adminId = "33333333-3333-4333-8333-333333333333";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

for (const providerClassification of ["independent", "organization"] as const) test(
  `Admin approval and ${providerClassification} sitter visibility remain separate and auditable`, async () => {
  const application = { id: applicationId, applicant_id: providerId, intended_role: "pet_sitter",
    application_status: "submitted", submitted_information: {} };
  const status = { verification_status: "unverified", partnership_status: "non_partner",
    operational_status: "inactive", launch_eligible: false, onboarding_completed_at: null,
    authorized_approval_at: null, approved_application_id: null } as {
      verification_status: string; partnership_status: string; operational_status: string;
      launch_eligible: boolean; onboarding_completed_at: Date | null;
      authorized_approval_at: Date | null; approved_application_id: string | null;
    };
  let activityQuery = "";
  const writes: { sql: string; values: unknown[] }[] = [];
  const query = async (sql: string, values: unknown[] = []): Promise<{ rows: Record<string, unknown>[] }> => {
    if (sql.includes("select * from (")) activityQuery = sql;
    if (sql.includes("as pending_applications")) return { rows: [{ pending_applications: 1,
      approved_providers: 0, active_sitters: 0, active_businesses: 0,
      restricted_accounts: 0, suspended_providers: 0 }] };
    if (sql.includes("as publicly_eligible") && sql.includes("as workspace_eligible")) return { rows: [{
      id: providerId, active_role: "pet_sitter", provider_classification: providerClassification,
      application_status: application.application_status, verification_status: "unverified",
      operational_status: "inactive", launch_eligible: false, publicly_eligible: false,
      workspace_eligible: false, sitter_profile: null, booking_count: 0, open_booking_count: 0,
    }] };
    if (sql.includes("from public.petsy_provider_applications") && sql.includes("where application_status in"))
      return { rows: [{ id: applicationId, application_status: application.application_status }] };
    if (sql.includes("select active_role, migration_resolution_required") && !sql.includes("for update"))
      return { rows: [{ active_role: values[0] === adminId ? "admin" : "pet_sitter", migration_resolution_required: false }] };
    if (sql.includes("select id, applicant_id, intended_role, application_status")) return { rows: [{ ...application }] };
    if (sql.includes("select application_status from public.petsy_provider_applications"))
      return { rows: [{ application_status: application.application_status }] };
    if (sql.includes("from public.petsy_accounts account") && sql.includes("for update of account"))
      return { rows: [{ active_role: "pet_sitter", migration_resolution_required: false, provider_classification: providerClassification }] };
    if (sql.includes("select verification_status, partnership_status, operational_status")) return { rows: [{ ...status }] };
    if (sql.includes("petsy_provider_workspace_eligible")) return { rows: [{ eligible: status.operational_status !== "suspended" && Boolean(status.approved_application_id) }] };
    if (sql.includes("select profile, provider_classification"))
      return { rows: [{ provider_classification: providerClassification, profile: {
        name: "Pet Nanny", address: "123 Test Street", description: "A complete organization provider profile.",
        schedule: { mode: "none", dates: [], weekdays: [] }, listing: {
          petTypes: ["Dogs"], experienceYears: 2, careApproach: "Care", maxPets: 2,
          longStayNights: 1, introAvailable: false,
          services: [{ name: "Overnight care", description: "Night care", price: 500, unit: "night",
            scheduling: { overnightAvailability: { weekdays: [1], checkIn: { start: "18:00", end: "20:00" }, checkOut: { start: "07:00", end: "09:00" } } } }],
        },
      } }] };
    if (sql.trimStart().startsWith("update public.petsy_provider_applications")) application.application_status = values[1] as string;
    if (sql.includes("approved_application_id = excluded.approved_application_id")) {
      status.approved_application_id = values[1] as string;
      status.onboarding_completed_at = new Date();
    }
    if (sql.trimStart().startsWith("update public.petsy_provider_statuses")) {
      const column = /set (\w+) = \$2/.exec(sql)?.[1] as keyof typeof status;
      Object.assign(status, { [column]: values[1] });
    }
    if (/^\s*(insert|update)/i.test(sql)) writes.push({ sql, values });
    return { rows: [] };
  };
  const client = { query, release() {} } as unknown as pg.PoolClient;
  const pool = { query, connect: async () => client } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({ data: { user: { id: token } }, error: null }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/admin`;
  const put = (path: string, token: string, body: unknown) => fetch(`${base}${path}`, {
    method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await fetch(`${base}/dashboard`, { headers: { Authorization: `Bearer ${providerId}` } })).status, 403);
    const overview = await fetch(`${base}/dashboard`, { headers: { Authorization: `Bearer ${adminId}` } });
    assert.equal(overview.status, 200);
    assert.match(activityQuery, /application\.applicant_id::text as target_id/);
    assert.match(activityQuery, /audit\.account_id::text as target_id/);
    const overviewData = await overview.json() as {
      summary: { pending_applications: number };
      providers: { visibility_can_enable: boolean; visibility_blockers: string[];
        operation_activation_can_enable: boolean; operation_activation_blockers: string[] }[];
    };
    assert.equal(overviewData.summary.pending_applications, 1);
    assert.equal(overviewData.providers[0].visibility_can_enable, false);
    assert.ok(overviewData.providers[0].visibility_blockers.length > 0);
    assert.equal(overviewData.providers[0].operation_activation_can_enable, false);
    assert.ok(overviewData.providers[0].operation_activation_blockers.some((blocker) => blocker.includes("verified")));
    assert.equal((await fetch(`${base}/notifications`, { headers: { Authorization: `Bearer ${adminId}` } })).status, 200);
    assert.equal((await put(`/applications/${applicationId}/review`, providerId, { status: "approved" })).status, 403);
    assert.equal((await put(`/applications/${applicationId}/review`, adminId, { status: "rejected", reason: "No" })).status, 422);
    application.application_status = "draft";
    assert.equal((await put(`/providers/${providerId}/status`, adminId,
      { kind: "verification", value: "pending", reason: "Begin verification review" })).status, 409);
    assert.equal(status.verification_status, "unverified");
    application.application_status = "submitted";
    assert.equal((await put(`/applications/${applicationId}/review`, adminId,
      { status: "approved", reason: "Profile reviewed" })).status, 200);
    assert.equal(application.application_status, "approved");
    assert.equal(status.approved_application_id, applicationId);
    const blockedActivation = await put(`/providers/${providerId}/status`, adminId,
      { kind: "operational", value: "active", reason: "Launch checks" });
    assert.equal(blockedActivation.status, 409);
    assert.match((await blockedActivation.json() as { error: string }).error, /Start verification review/);
    assert.equal((await put(`/providers/${providerId}/status`, adminId,
      { kind: "verification", value: "pending" })).status, 200);
    assert.equal(status.verification_status, "pending");
    assert.equal((await put(`/providers/${providerId}/status`, adminId,
      { kind: "verification", value: "verified" })).status, 200);
    assert.equal(status.verification_status, "verified");
    assert.equal(status.operational_status, "inactive");
    assert.equal(status.verification_status, "verified");
    assert.equal((await put(`/applications/${applicationId}/review`, adminId, { status: "rejected", reason: "No longer eligible" })).status, 409);
    assert.equal((await put(`/providers/${providerId}/status`, adminId, { kind: "verification", value: "pending", reason: "Review requested" })).status, 409);
    assert.equal((await put(`/providers/${providerId}/status`, adminId,
      { kind: "operational", value: "active" })).status, 200);
    assert.equal(status.operational_status, "active");
    assert.equal((await put(`/providers/${providerId}/status`, adminId, { kind: "launch", value: true })).status, 200);
    assert.equal((await put(`/providers/${providerId}/status`, adminId, { kind: "launch", value: false })).status, 200);
    assert.equal(status.verification_status, "verified");
    assert.equal(status.operational_status, "active");
    status.operational_status = "suspended";
    assert.equal((await put(`/providers/${providerId}/status`, adminId, { kind: "launch", value: true })).status, 409);
    status.operational_status = "inactive";
    assert.ok(writes.some((item) => item.sql.includes("petsy_provider_application_reviews") && item.values[1] === adminId));
    assert.ok(writes.some((item) => item.sql.includes("petsy_provider_status_audit") && item.values[1] === adminId));
    assert.ok(writes.some((item) => item.sql.includes("petsy_provider_status_audit") &&
      item.values[2] === "verification" && item.values[4] === "verified" &&
      item.values[5] === "Admin changed verification status to verified"));
    assert.ok(writes.some((item) => item.sql.includes("petsy_provider_status_audit") &&
      item.values[2] === "operational" && item.values[4] === "active" &&
      item.values[5] === "Admin changed operations status to active"));
    assert.ok(writes.some((item) => item.sql.includes("petsy_provider_status_audit") && item.values[5] === "Enabled public visibility"));
    assert.ok(writes.some((item) => item.sql.includes("provider_application_update")));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test("Admin creates public business listings and can only change their visibility", async () => {
  const listingId = "44444444-4444-4444-8444-444444444444";
  const adminBusiness = {
    id: listingId,
    name: "Paws and Co.",
    description: "Pet grooming and supplies.",
    address: "Naga City",
    image_paths: [`${adminId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`],
    logo_path: null,
    services: [{ id: "grooming", name: "Grooming", category: "grooming-hygiene",
      description: "Bath and coat care", imageUris: [], imagePaths: [] }],
    image_owner_id: adminId,
    is_public: true,
  };
  let isPublic = true;
  let insertedImagePaths: unknown;
  const writes: { sql: string; values: unknown[] }[] = [];
  const query = async (sql: string, values: unknown[] = []) => {
    if (sql.includes("select active_role, migration_resolution_required") && !sql.includes("for update"))
      return { rows: [{ active_role: values[0] === adminId ? "admin" : "pet_owner", migration_resolution_required: false }] };
    if (sql.includes("insert into public.petsy_admin_businesses")) {
      insertedImagePaths = values[3];
      return { rows: [adminBusiness] };
    }
    if (sql.includes("select is_public from public.petsy_admin_businesses"))
      return { rows: [{ is_public: isPublic }] };
    if (sql.includes("update public.petsy_admin_businesses set is_public")) {
      isPublic = values[1] as boolean;
      return { rows: [] };
    }
    if (/^\s*(insert|update)/i.test(sql)) writes.push({ sql, values });
    return { rows: [] };
  };
  const client = { query, release() {} } as unknown as pg.PoolClient;
  const pool = { query, connect: async () => client } as unknown as pg.Pool;
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: { id: token === "admin" ? adminId : providerId } },
    error: null,
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/admin/businesses`;
  const input = {
    name: adminBusiness.name,
    description: adminBusiness.description,
    address: adminBusiness.address,
    imageUris: [],
    imagePaths: [`${adminId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`],
    logoPath: null,
    services: adminBusiness.services,
  };
  const request = (token: string, method: string, path = "", body?: unknown) =>
    fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  try {
    assert.equal((await request("provider", "POST", "", input)).status, 403);
    assert.equal(writes.length, 0);
    const created = await request("admin", "POST", "", input);
    assert.equal(created.status, 201);
    const profile = (await created.json() as { business: { id: string; isPublic: boolean } }).business;
    assert.equal(profile.id, `business-${listingId}`);
    assert.equal(profile.isPublic, true);
    assert.equal(insertedImagePaths, JSON.stringify(input.imagePaths));
    assert.ok(writes.some((write) =>
      write.sql.includes("petsy_admin_business_audit") && write.values[1] === adminId,
    ));

    const hidden = await request("admin", "PUT", `/${profile.id}/visibility`, { isPublic: false });
    assert.equal(hidden.status, 200);
    assert.equal(isPublic, false);
    assert.ok(writes.some((write) =>
      write.sql.includes("petsy_admin_business_audit") && write.values[1] === adminId &&
      write.values[3] === false,
    ));
    assert.equal(
      (await request("admin", "PUT", `/${listingId}/visibility`, { isPublic: false })).status,
      409,
    );
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
