import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { estimateCatalogPrice, estimateRequestSchema, type EstimatePet } from "./estimate.js";
import { providerCatalogSchema } from "./model.js";

const savedPet = z.object({ petType: z.string(),
  weightKg: z.number().finite().positive().nullable().optional(),
  sizeCategory: z.enum(["Small", "Medium", "Large", "XL/Giant"]).nullable().optional() });
const estimateInputSchema = estimateRequestSchema.extend({ persist: z.boolean().optional() });

export function registerCatalogEstimateRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me/owner/estimate-pets", async (_request, response) => {
    const rows = await pool.query<{ id: string; position: number; profile: unknown }>(
      `select id, position, profile from public.petsy_pets
       where owner_id = $1 order by position`, [response.locals.userId as string],
    );
    response.json({ pets: rows.rows.map((row) => {
      const profile = savedPet.safeParse(row.profile);
      return { id: row.id, position: row.position,
        petType: profile.success ? profile.data.petType : null,
        weightKg: profile.success ? profile.data.weightKg ?? null : null,
        sizeCategory: profile.success ? profile.data.sizeCategory ?? null : null };
    }) });
  });

  app.get("/v1/me/owner/estimates/:id", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) { response.status(404).json({ error: "Estimate unavailable." }); return; }
    const result = await pool.query<{ id: string; snapshot: unknown }>(
      `select id, snapshot from public.petsy_provider_price_estimates
       where id = $1 and owner_id = $2`, [id.data, response.locals.userId as string],
    );
    if (!result.rows[0]) { response.status(404).json({ error: "Estimate unavailable." }); return; }
    response.json({ estimateId: result.rows[0].id, snapshot: result.rows[0].snapshot });
  });

  app.post("/v1/me/owner/estimate", async (request, response) => {
    const parsed = estimateInputSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose a provider, service, owned pets, dates, and explicit quantities." });
      return;
    }
    const ownerId = response.locals.userId as string;
    const { persist, ...input } = parsed.data;
    const result = await inTransaction(pool, async (client) => {
      const provider = await client.query<{ eligible: boolean }>(
        `select exists (select 1 from public.petsy_accounts account
           join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
           where account.id = $1 and account.active_role = 'pet_sitter'
             and sitter.provider_classification in ('independent', 'organization')
             and not account.migration_resolution_required
             and public.petsy_provider_public_eligible(account.id)) as eligible`, [input.providerId],
      );
      if (!provider.rows[0]?.eligible) return { httpStatus: 404, error: "Provider unavailable." };
      const owned = await client.query<{ id: string; profile: unknown }>(
        `select id, profile from public.petsy_pets where owner_id = $1 and id = any($2::uuid[])
         for share`, [ownerId, input.petIds],
      );
      if (owned.rows.length !== input.petIds.length)
        return { httpStatus: 403, error: "Choose pets from your own account." };
      const pets: EstimatePet[] = [];
      for (const id of input.petIds) {
        const profile = savedPet.safeParse(owned.rows.find((row) => row.id === id)?.profile);
        if (!profile.success) return { httpStatus: 422, error: "A selected pet profile needs correction." };
        pets.push({ id, petType: profile.data.petType, weightKg: profile.data.weightKg ?? null,
          sizeCategory: profile.data.sizeCategory ?? null });
      }
      const catalogRows = await client.query<{ catalog: unknown }>(
        `select catalog from public.petsy_provider_catalog_versions
         where provider_id = $1 order by version desc limit 1`, [input.providerId],
      );
      if (!catalogRows.rows[0]) return { httpStatus: 404, error: "Provider catalog unavailable." };
      const catalog = providerCatalogSchema.safeParse(catalogRows.rows[0].catalog);
      if (!catalog.success) return { httpStatus: 503, error: "Provider pricing needs review." };
      const estimate = estimateCatalogPrice(catalog.data, input, pets, true);
      if (estimate.status !== "estimate" || persist === false)
        return { httpStatus: 200, estimateId: null, ...estimate };
      const saved = await client.query<{ id: string }>(
        `insert into public.petsy_provider_price_estimates
         (owner_id, provider_id, service_id, catalog_version, snapshot)
         values ($1, $2, $3, $4, $5::jsonb) returning id`,
        [ownerId, input.providerId, input.serviceId, catalog.data.version,
          JSON.stringify(estimate.snapshot)],
      );
      return { httpStatus: 200, estimateId: saved.rows[0].id, ...estimate };
    });
    const { httpStatus, ...body } = result;
    response.status(httpStatus).json(body);
  });
}
