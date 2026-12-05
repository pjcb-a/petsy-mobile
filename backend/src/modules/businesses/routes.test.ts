import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import type pg from "pg";

import { createApp } from "../../app.js";
import type { BackendConfig } from "../../infrastructure/config.js";

const ownerId = "b22576f1-0371-45a8-865e-829ee990174e";
const businessOwnerId = "c33576f1-0371-45a8-865e-829ee990174e";
const config: BackendConfig = {
  databaseUrl: "postgresql://user:password@localhost:5432/petsy",
  supabaseUrl: "https://example.supabase.co", supabasePublishableKey: "example",
  port: 3001, corsOrigins: ["http://localhost:8082"],
};

test("business API derives ownership and review identity from the verified session", async () => {
  const calls: { sql: string; values?: unknown[] }[] = [];
  const emailEvents: string[] = [];
  let businessRow: { account_id: string; name: string; description: string; address: string;
    image_paths: string[] | null; logo_path: string | null; services: Record<string, unknown>[] } = { account_id: businessOwnerId, name: "Paws and Co.",
    description: "Pet grooming and supplies.", address: "Naga City",
    image_paths: null, logo_path: null,
    services: [{ id: "grooming", name: "Grooming", category: "grooming-hygiene",
      description: "Bath and coat care" }] };
  const reviewRow = {
    id: "d44576f1-0371-45a8-865e-829ee990174e", business_owner_id: businessOwnerId,
    reviewer_id: ownerId, reviewer_name: "Nina", score: 5, comment: "Helpful staff",
    created_at: new Date("2026-10-31T00:00:00Z"),
  };
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      if (sql.includes("select active_role, migration_resolution_required"))
        return { rows: [{ active_role: values?.[0] === ownerId ? "pet_owner" : "pet_business_owner", migration_resolution_required: false }] };
      if (sql.includes("from auth.users")) return { rows: [{ email: `${values?.[0]}@example.com` }] };
      if (sql.includes("insert into public.petsy_email_outbox")) {
        emailEvents.push(values?.[0] as string);
        return { rows: [] };
      }
      if (sql.includes("insert into public.petsy_businesses")) {
        if (values?.[0] !== businessOwnerId) return { rows: [] };
        businessRow = { ...businessRow, image_paths: JSON.parse(values[4] as string),
          logo_path: values[7] ? values[5] as string | null : businessRow.logo_path,
          services: JSON.parse(values[6] as string) };
        return { rows: [businessRow] };
      }
      if (sql.includes("from public.petsy_businesses where account_id")) return { rows: values?.[0] === businessOwnerId ? [businessRow] : [] };
      if (sql.includes("insert into public.petsy_business_reviews")) return { rows: [reviewRow] };
      if (sql.includes("from public.petsy_businesses") && sql.includes("petsy_provider_public_eligible")) return { rows: [businessRow] };
      if (sql.includes("from public.petsy_business_reviews") && sql.includes("petsy_provider_public_eligible")) return { rows: [reviewRow] };
      return { rows: [] };
    },
  } as unknown as pg.Pool;
  (pool as unknown as { connect: () => Promise<unknown> }).connect = async () => ({
    query: pool.query.bind(pool),
    release: () => undefined,
  });
  const auth = { auth: { getUser: async (token: string) => ({
    data: { user: token === "owner" ? { id: ownerId } : token === "business" ? { id: businessOwnerId } : null },
    error: token === "owner" || token === "business" ? null : new Error("Invalid"),
  }) } } as unknown as SupabaseClient;
  const server = createApp({ config, pool, auth }).listen(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const input = {
      name: "Paws and Co.", description: "Pet grooming and supplies.", address: "Naga City",
      imageUris: [], services: [{ id: "grooming", name: "Grooming", category: "grooming-hygiene",
        description: "Bath and coat care", imageUris: [] }],
    };
    const denied = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
      body: JSON.stringify(input) });
    assert.equal(denied.status, 403);
    assert.equal(calls.some((call) => call.sql.includes("insert into public.petsy_businesses")), false);
    const photo = `${businessOwnerId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`;
    const wrongOwner = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, imagePaths: [`${ownerId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`] }) });
    assert.equal(wrongOwner.status, 422);
    const otherLogo = `business/${ownerId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`;
    const wrongLogo = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, logoPath: otherLogo }) });
    assert.equal(wrongLogo.status, 422);
    const logo = `business/${businessOwnerId}/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg`;
    const withImages = { ...input, imagePaths: [photo], logoPath: logo, services: [{ ...input.services[0], imagePaths: [photo] }] };
    const savedBusiness = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify(withImages) });
    assert.equal(savedBusiness.status, 200);
    assert.deepEqual((await savedBusiness.json() as { business: { imagePaths: string[];
      services: { imagePaths: string[] }[] } }).business.imagePaths, [photo]);
    assert.equal(businessRow.logo_path, logo);
    const ownBusiness = await fetch(`${base}/v1/me/business`, { headers: { Authorization: "Bearer business" } });
    const own = (await ownBusiness.json() as { business: { id: string; services: { imagePaths: string[] }[] } }).business;
    assert.equal(own.id, `business-${businessOwnerId}`);
    assert.deepEqual(own.services[0].imagePaths, [photo]);
    const directory = await fetch(`${base}/v1/businesses`, { headers: { Authorization: "Bearer owner" } });
    assert.deepEqual((await directory.json() as { businesses: { id: string }[] }).businesses.map((business) => business.id), [`business-${businessOwnerId}`]);
    const publicDirectory = await fetch(`${base}/v1/businesses`);
    const publicBusiness = (await publicDirectory.json() as { businesses: { logoPath: string; imagePaths: null }[] }).businesses[0];
    assert.equal(publicBusiness.logoPath, logo);
    assert.equal(publicBusiness.imagePaths, null);
    const legacySave = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify(input) });
    assert.equal(legacySave.status, 200);
    assert.equal(businessRow.logo_path, logo);
    const removeLogo = await fetch(`${base}/v1/me/business`, { method: "PUT",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, logoPath: null }) });
    assert.equal(removeLogo.status, 200);
    assert.equal(businessRow.logo_path, null);

    const selfReview = await fetch(`${base}/v1/businesses/business-${businessOwnerId}/reviews`, { method: "POST",
      headers: { Authorization: "Bearer business", "Content-Type": "application/json" },
      body: JSON.stringify({ score: 5, comment: "My store" }) });
    assert.equal(selfReview.status, 403);

    const review = await fetch(`${base}/v1/businesses/business-${businessOwnerId}/reviews`, { method: "POST",
      headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
      body: JSON.stringify({ score: 5, comment: "Helpful staff", reviewerName: "Forged" }) });
    assert.equal(review.status, 201);
    const saved = await review.json() as { review: { reviewerName: string; reviewerEmail?: string } };
    assert.equal(saved.review.reviewerName, "Nina");
    assert.equal("reviewerEmail" in saved.review, false);
    assert.ok(emailEvents.includes(`business-review:${reviewRow.id}`));
    const write = calls.find((call) => call.sql.includes("insert into public.petsy_business_reviews"));
    assert.deepEqual(write?.values, [businessOwnerId, ownerId, 5, "Helpful staff"]);
    const feed = await fetch(`${base}/v1/business-reviews`, { headers: { Authorization: "Bearer business" } });
    const firstReview = (await feed.json() as { reviews: { reviewerAccountId: string; reviewerEmail?: string }[] }).reviews[0];
    assert.equal(firstReview.reviewerAccountId, "");
    assert.equal(firstReview.reviewerEmail, undefined);
    const ownFeed = await fetch(`${base}/v1/business-reviews`, { headers: { Authorization: "Bearer owner" } });
    assert.equal((await ownFeed.json() as { reviews: { reviewerAccountId: string }[] }).reviews[0].reviewerAccountId, ownerId);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
