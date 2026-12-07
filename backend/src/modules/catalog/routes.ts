import type { Express } from "express";
import type pg from "pg";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { legacyBookableCatalogService, providerCatalogSchema, providerMaySetSizePolicies, type ProviderCatalog } from "./model.js";
import { sitterSchema } from "../sitters/schema.js";

const saveRequest = z.object({
  expectedVersion: z.number().int().nonnegative(),
  catalog: z.object({ services: z.unknown(), sizePolicies: z.unknown(), addOns: z.unknown() }).strict(),
}).strict();
type CatalogRow = { catalog: ProviderCatalog; version: number };

function changedServiceIds(next: ProviderCatalog, previous: ProviderCatalog | null): string[] {
  const changed = new Set<string>();
  const oldServices = new Map(previous?.services.map((service) => [service.id, service]) ?? []);
  const newServices = new Map(next.services.map((service) => [service.id, service]));
  for (const service of next.services)
    if (JSON.stringify(service) !== JSON.stringify(oldServices.get(service.id))) changed.add(service.id);
  for (const service of previous?.services ?? [])
    if (!newServices.has(service.id)) changed.add(service.id);

  const oldAddOns = new Map(previous?.addOns.map((addOn) => [addOn.id, addOn]) ?? []);
  const newAddOns = new Map(next.addOns.map((addOn) => [addOn.id, addOn]));
  for (const addOn of next.addOns)
    if (JSON.stringify(addOn) !== JSON.stringify(oldAddOns.get(addOn.id)))
      for (const id of [...addOn.serviceIds, ...(oldAddOns.get(addOn.id)?.serviceIds ?? [])]) changed.add(id);
  for (const addOn of previous?.addOns ?? [])
    if (!newAddOns.has(addOn.id)) for (const id of addOn.serviceIds) changed.add(id);

  if (JSON.stringify(next.sizePolicies) !== JSON.stringify(previous?.sizePolicies ?? [])) {
    for (const service of [...next.services, ...(previous?.services ?? [])])
      if (service.petTypes?.some((type) => next.sizePolicies.some((policy) => policy.petType === type) ||
          previous?.sizePolicies.some((policy) => policy.petType === type))) changed.add(service.id);
  }
  return [...changed].sort();
}

export function registerProviderCatalogRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/sitters/:id/catalog", async (request, response) => {
    const providerId = z.uuid().safeParse(typeof request.params.id === "string" &&
      request.params.id.startsWith("sitter-") ? request.params.id.slice(7) : "");
    if (!providerId.success) { response.status(404).json({ error: "Provider unavailable." }); return; }
    const result = await pool.query<{ catalog: ProviderCatalog; profile: unknown; provider_classification: string }>(
      `select version.catalog, sitter.profile, sitter.provider_classification
       from public.petsy_sitter_profiles sitter
       join public.petsy_accounts account on account.id = sitter.account_id
         and account.active_role = 'pet_sitter' and not account.migration_resolution_required
       join lateral (select catalog from public.petsy_provider_catalog_versions
         where provider_id = sitter.account_id order by version desc limit 1) version on true
       where sitter.account_id = $1 and public.petsy_provider_listing_eligible(sitter.account_id)`,
      [providerId.data],
    );
    const row = result.rows[0];
    if (!row) { response.status(404).json({ error: "Provider catalog unavailable." }); return; }
    const parsed = providerCatalogSchema.safeParse(row.catalog);
    if (!parsed.success || parsed.data.providerId !== providerId.data) {
      response.status(503).json({ error: "Provider catalog needs review." }); return;
    }
    const legacy = row.provider_classification === "independent" ? sitterSchema.safeParse(row.profile) : null;
    const services = parsed.data.services.filter((service) => service.active).map((service) => ({
      id: service.id, name: service.name, description: service.description,
      imagePaths: service.imagePaths, petTypes: service.petTypes,
      durationOptions: service.durationOptions,
      durationPrices: service.durationPrices.map((price) => ({ duration: price.duration,
        advertisedPrice: price.advertisedPrice, advertisedBasis: price.advertisedBasis })),
      advertisedPrice: service.advertisedPrice, advertisedBasis: service.advertisedBasis,
      coverageRestriction: service.coverageRestriction,
      sizeSurcharges: service.sizeSurcharges,
      additionalPetFee: service.additionalPetFee ?? { state: "unconfigured" },
      sizeFeeMayApply: service.sizeSurcharges.some((fee) => fee.state === "configured"),
      bookingAvailable: Boolean(row.provider_classification === "independent" && legacy?.success &&
        legacyBookableCatalogService(service, legacy.data)),
    }));
    const visibleIds = new Set(services.map((service) => service.id));
    const addOns = parsed.data.addOns.filter((addOn) => addOn.active &&
      addOn.serviceIds.some((id) => visibleIds.has(id))).map((addOn) => ({
      id: addOn.id, name: addOn.name, description: addOn.description,
      advertisedPrice: addOn.advertisedPrice, advertisedBasis: addOn.advertisedBasis,
      kind: addOn.kind, coverageRestriction: addOn.coverageRestriction,
      quantityLimit: addOn.quantityLimit,
      serviceIds: addOn.serviceIds.filter((id) => visibleIds.has(id)),
    }));
    response.json({ catalog: { providerId: providerId.data, version: parsed.data.version,
      sizePolicies: parsed.data.sizePolicies.filter((policy) => policy.active), services, addOns } });
  });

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
      response.status(503).json({ error: "Saved service catalog needs correction." }); return;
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
    const services = Array.isArray(input.data.catalog.services)
      ? input.data.catalog.services.map((service) => service && typeof service === "object" &&
          !Array.isArray(service) ? { additionalPetFee: { state: "unconfigured" },
            ...(service as Record<string, unknown>) } : service)
      : input.data.catalog.services;
    const catalog = providerCatalogSchema.safeParse({
      ...input.data.catalog, services, providerId: accountId, version: input.data.expectedVersion + 1,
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
      const prior = current ? providerCatalogSchema.safeParse(current.catalog) : null;
      if (prior && (!prior.success || prior.data.providerId !== accountId || prior.data.version !== current.version))
        return { status: 503, error: "Saved service catalog needs correction." };
      const priorCatalog = prior?.success ? prior.data : null;
      if (!providerMaySetSizePolicies(catalog.data.sizePolicies, priorCatalog?.sizePolicies ?? []))
        return { status: 422, error: "Only the approved dog weight boundaries may be used." };
      await client.query(
        `insert into public.petsy_provider_catalog_versions (provider_id, version, catalog, changed_service_ids)
         values ($1, $2, $3::jsonb, $4::uuid[])`,
        [accountId, catalog.data.version, JSON.stringify(catalog.data),
          changedServiceIds(catalog.data, priorCatalog)],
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
      response.status(503).json({ error: "Saved service catalog needs correction." }); return;
    }
    response.json({ catalog: catalog?.data ?? null });
  });
}
