import type { Express } from "express";
import type pg from "pg";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { providerCatalogSchema, providerMaySetSizePolicies, type ProviderCatalog } from "./model.js";

const saveRequest = z.object({
  expectedVersion: z.number().int().nonnegative(),
  catalog: z.object({ services: z.unknown(), sizePolicies: z.unknown(), addOns: z.unknown() }).strict(),
}).strict();
type CatalogRow = { catalog: ProviderCatalog; version: number };

export function registerProviderCatalogRoutes(app: Express, pool: pg.Pool) {
  app.post("/v1/me/sitter/catalog/id", (_request, response) => {
    response.json({ id: randomUUID() });
  });

  app.get("/v1/me/sitter/catalog", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<CatalogRow>(
      `select version, catalog from public.petsy_provider_catalog_versions
       where provider_id = $1 order by version desc limit 1`, [accountId],
    );
    const row = result.rows[0];
    const catalog = row ? providerCatalogSchema.safeParse(row.catalog) : null;
    if (catalog && !catalog.success) {
      response.status(503).json({ error: "Saved service catalog needs administrative review." }); return;
    }
    response.json({ catalog: catalog?.data ?? null });
  });

  app.put("/v1/me/sitter/catalog", async (request, response) => {
    const input = saveRequest.safeParse(request.body);
    if (!input.success) {
      response.status(422).json({ error: "Invalid service catalog request." });
      return;
    }
    const accountId = response.locals.userId as string;
    const catalog = providerCatalogSchema.safeParse({
      ...input.data.catalog, providerId: accountId, version: input.data.expectedVersion + 1,
      currency: "PHP", source: "authorized",
    });
    if (!catalog.success || catalog.data.services.some((service) =>
      service.imagePaths.some((path) => !path.startsWith(`sitter/${accountId}/`)))) {
      response.status(422).json({ error: "Review service details, pricing, images, and add-ons." });
      return;
    }
    const result = await inTransaction(pool, async (client) => {
      const profile = await client.query<{ id: string }>(
        `select account.id from public.petsy_accounts account
         join public.petsy_sitter_profiles sitter on sitter.account_id = account.id
         where account.id = $1 and account.active_role = 'pet_sitter'
           and not account.migration_resolution_required for update of account`, [accountId],
      );
      if (!profile.rows[0]) return { status: 403, error: "A Pet Sitter profile is required." };
      const previous = await client.query<CatalogRow>(
        `select version, catalog from public.petsy_provider_catalog_versions
         where provider_id = $1 order by version desc limit 1`, [accountId],
      );
      const current = previous.rows[0];
      if ((current?.version ?? 0) !== input.data.expectedVersion)
        return { status: 409, error: "Services changed elsewhere. Reload before saving." };
      if (!providerMaySetSizePolicies(catalog.data.sizePolicies, current?.catalog.sizePolicies ?? []))
        return { status: 422, error: "Only the approved dog weight boundaries may be used." };
      await client.query(
        `insert into public.petsy_provider_catalog_versions (provider_id, version, catalog)
         values ($1, $2, $3::jsonb)`,
        [accountId, catalog.data.version, JSON.stringify(catalog.data)],
      );
      return { status: 200, catalog: catalog.data };
    });
    response.status(result.status).json(result);
  });

  app.get("/v1/admin/provider-catalog/:id", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) { response.status(422).json({ error: "Invalid provider ID." }); return; }
    const result = await pool.query<CatalogRow>(
      `select version, catalog from public.petsy_provider_catalog_versions
       where provider_id = $1 order by version desc limit 1`, [id.data],
    );
    const row = result.rows[0];
    const catalog = row ? providerCatalogSchema.safeParse(row.catalog) : null;
    if (catalog && !catalog.success) {
      response.status(503).json({ error: "Saved service catalog needs administrative review." }); return;
    }
    response.json({ catalog: catalog?.data ?? null });
  });
}
