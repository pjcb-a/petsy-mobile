import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { providerProfileLocked } from "../providers/profile.js";

import { businessSchema, reviewSchema, type BusinessInput } from "./schema.js";

type BusinessRow = {
  id: string;
  name: string;
  description: string;
  address: string;
  image_paths: string[] | null;
  logo_path: string | null;
  image_owner_id: string;
  services: BusinessInput["services"];
};

type ReviewRow = {
  id: string;
  business_owner_id: string;
  reviewer_id: string;
  reviewer_name: string;
  score: number;
  comment: string;
  created_at: Date | string;
};

const businessId = (id: string) => `business-${id}`;
const toBusiness = (row: BusinessRow) => ({
  id: businessId(row.id),
  ownerAccountId: row.id,
  name: row.name,
  description: row.description,
  address: row.address,
  imageUris: [] as string[],
  imagePaths: row.image_paths ?? null,
  logoPath: row.logo_path,
  services: row.services.map((service) => ({ ...service, imageUris: [] as string[],
    imagePaths: service.imagePaths ?? null })),
});
const toReview = (row: ReviewRow, viewerId: string) => ({
  id: row.id,
  businessId: businessId(row.business_owner_id),
  reviewerAccountId: row.reviewer_id === viewerId ? viewerId : "",
  reviewerName: row.reviewer_name,
  score: row.score,
  comment: row.comment,
  createdAt: new Date(row.created_at).toISOString(),
});

const businessColumns = "id, name, description, address, image_paths, logo_path, image_owner_id, services";

export function registerBusinessRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/businesses", async (_request, response) => {
    const result = await pool.query<BusinessRow>(
      `select ${businessColumns} from public.petsy_admin_businesses
       where is_public
       order by updated_at desc, id`,
    );
    const businesses = result.rows.map(toBusiness);
    response.json({ businesses: response.locals.userId ? businesses : businesses.map((business) => ({
      ...business,
      imagePaths: null,
      services: business.services.map((service) => ({ ...service, imagePaths: null })),
    })) });
  });

  app.get("/v1/me/business", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<BusinessRow>(
      `select account_id as id, name, description, address, image_paths, logo_path,
        account_id as image_owner_id, services from public.petsy_businesses where account_id = $1`,
      [accountId],
    );
    response.json({ business: result.rows[0] ? toBusiness(result.rows[0]) : null });
  });

  app.put("/v1/me/business", async (request, response) => {
    if (response.locals.accountRole === "pet_business_owner") {
      response.status(410).json({ error: "Business listings are managed by Admin." });
      return;
    }
    const parsed = businessSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Complete the business profile" });
      return;
    }
    const accountId = response.locals.userId as string;
    if (await providerProfileLocked(pool, accountId)) {
      response.status(409).json({ error: "This profile is locked during application review." });
      return;
    }
    const business = parsed.data;
    const allPaths = [
      ...business.imagePaths,
      ...business.services.flatMap((service) => service.imagePaths),
    ];
    if (allPaths.some((path) => !path.startsWith(`${accountId}/`)) ||
      (business.logoPath && !business.logoPath.startsWith(`business/${accountId}/`))) {
      response.status(422).json({ error: "Business images must belong to your account." });
      return;
    }
    const result = await pool.query<{
      account_id: string; name: string; description: string; address: string;
      image_paths: string[] | null; logo_path: string | null; services: BusinessInput["services"];
    }>(
      `insert into public.petsy_businesses (account_id, name, description, address, image_paths, logo_path, services)
       select id, $2, $3, $4, $5::jsonb, $6, $7::jsonb from public.petsy_accounts
       where id = $1 and active_role = 'pet_business_owner'
       on conflict (account_id) do update set name = excluded.name,
         description = excluded.description, address = excluded.address,
         image_paths = excluded.image_paths,
         logo_path = case when $8::boolean then excluded.logo_path else public.petsy_businesses.logo_path end,
         services = excluded.services, updated_at = now()
       returning account_id, name, description, address, image_paths, logo_path, services`,
      [accountId, business.name, business.description, business.address,
        JSON.stringify(business.imagePaths), business.logoPath ?? null, JSON.stringify(business.services),
        business.logoPath !== undefined],
    );
    if (!result.rows[0]) {
      response.status(403).json({ error: "A Pet Business Owner account is required to save this profile." });
      return;
    }
    response.json({ business: toBusiness({
      ...result.rows[0],
      id: result.rows[0].account_id,
      image_owner_id: result.rows[0].account_id,
    }) });
  });

  app.get("/v1/business-reviews", async (_request, response) => {
    const result = await pool.query<ReviewRow>(
      `select review.id, review.business_owner_id, review.reviewer_id, review.reviewer_name,
        review.score, review.comment, review.created_at
       from public.petsy_business_reviews review
       join public.petsy_admin_businesses business on business.id = review.business_owner_id
       where business.is_public
       order by review.created_at desc, review.id`,
    );
    const viewerId = response.locals.userId as string;
    response.json({ reviews: result.rows.map((row) => toReview(row, viewerId)) });
  });

  app.post("/v1/businesses/:id/reviews", async (request, response) => {
    const ownerId = typeof request.params.id === "string" && request.params.id.startsWith("business-")
      ? request.params.id.slice("business-".length) : "";
    if (!z.uuid().safeParse(ownerId).success) {
      response.status(404).json({ error: "Business unavailable" });
      return;
    }
    const parsed = reviewSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose 1–5 stars and write a review of up to 500 characters." });
      return;
    }
    const reviewerId = response.locals.userId as string;
    const saved = await inTransaction(pool, async (client) => {
      const result = await client.query<ReviewRow>(
        `insert into public.petsy_business_reviews
           (business_owner_id, reviewer_id, reviewer_name, score, comment)
         select business.id, owner.account_id, owner.name, $3, $4
         from public.petsy_admin_businesses business
         join public.petsy_owner_profiles owner on owner.account_id = $2
         join public.petsy_accounts account on account.id = owner.account_id
         where business.id = $1 and business.is_public and account.active_role = 'pet_owner'
           and business.id <> owner.account_id
         on conflict (business_owner_id, reviewer_id) do nothing
         returning id, business_owner_id, reviewer_id, reviewer_name, score, comment, created_at`,
        [ownerId, reviewerId, parsed.data.score, parsed.data.comment],
      );
      return result.rows[0];
    });
    if (!saved) {
      const state = await pool.query<{ business_exists: boolean; owner_ready: boolean; reviewed: boolean; self_review: boolean }>(
        `select exists(select 1 from public.petsy_admin_businesses where id = $1 and is_public) as business_exists,
          exists(select 1 from public.petsy_owner_profiles owner
            join public.petsy_accounts account on account.id = owner.account_id
            where owner.account_id = $2 and account.active_role = 'pet_owner') as owner_ready,
          exists(select 1 from public.petsy_business_reviews
            where business_owner_id = $1 and reviewer_id = $2) as reviewed,
          exists(select 1 from public.petsy_admin_businesses
            where id = $1 and id = $2) as self_review`,
        [ownerId, reviewerId],
      );
      const status = state.rows[0];
      response.status(status?.self_review ? 403 : !status?.business_exists ? 404 : !status.owner_ready ? 403 : 409).json({
        error: status?.self_review ? "You cannot review your own business."
          : !status?.business_exists ? "Business unavailable"
          : !status.owner_ready ? "Complete your owner profile before reviewing."
            : "You have already reviewed this business.",
      });
      return;
    }
    response.status(201).json({ review: toReview(saved, reviewerId) });
  });
}
