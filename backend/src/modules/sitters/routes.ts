import type { Express } from "express";
import type pg from "pg";

import { careDateSchema, saveDateOverrideSchema, saveDateRangesSchema, setDateClosedSchema } from "./availability-schema.js";
import { inTransaction } from "../../infrastructure/db.js";
import { providerProfileLocked, type OrganizationSitterInput } from "../providers/profile.js";
import { providerCatalogSchema } from "../catalog/model.js";
import { parseSitterProfile, sitterDraftSchema, type SitterInput } from "./schema.js";

type SitterRow = { account_id: string; profile: SitterInput };
type PublicSitterRow = { account_id: string; profile: SitterInput | OrganizationSitterInput;
  provider_classification?: "independent" | "organization" | null;
  verification_status?: string | null; partnership_status?: string | null;
  catalog?: unknown };
type AvailabilityRow = {
  account_id: string;
  date: string;
  closed: boolean | null;
  range: { start: string; end: string; overnight: boolean } | null;
  overrideType?: "closed" | "custom" | null;
  ranges?: { start: string; end: string; overnight: boolean }[] | null;
};
const sitterId = (accountId: string) => `sitter-${accountId}`;
const toSitter = (row: PublicSitterRow) => ({
  id: sitterId(row.account_id),
  providerClassification: row.provider_classification ?? null,
  verificationStatus: row.verification_status ?? "unverified",
  partnershipStatus: row.partnership_status ?? "non_partner",
  catalogServices: (() => {
    const catalog = providerCatalogSchema.safeParse(row.catalog);
    return catalog.success && catalog.data.providerId === row.account_id
      ? catalog.data.services.filter((service) => service.active).map((service) => ({
        name: service.name, petTypes: service.petTypes,
      })) : [];
  })(),
  advertisedRate: (() => {
    const catalog = providerCatalogSchema.safeParse(row.catalog);
    const service = catalog.success && catalog.data.providerId === row.account_id
      ? catalog.data.services.find((item) => item.active && item.advertisedPrice) : null;
    return service ? { price: service.advertisedPrice, basis: service.advertisedBasis } : null;
  })(),
  profile: {
    ...Object.fromEntries(Object.entries(row.profile).filter(([key]) =>
      !["contactEmail", "contactPhone", "representativeName"].includes(key))),
    address: /\bNaga City\b/i.test(row.profile.address) ? "Naga City" : "Area available on request",
  },
});
const bookingRelevant = (profile: SitterInput, classification: string | null | undefined) => JSON.stringify({
  ...(classification === "organization" ? {} : { schedule: profile.schedule }),
  services: profile.listing.services.map((service) => [service.name,
    classification === "organization" ? undefined : service.scheduling?.overnightAvailability]),
  addOns: profile.listing.addOns ?? [],
  maxPets: profile.listing.maxPets,
  maxPetsPlus: profile.listing.maxPetsPlus,
  longStayNights: profile.listing.longStayNights,
});

export function registerSitterRoutes(app: Express, pool: pg.Pool) {
  app.get("/v1/me/sitter", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<SitterRow>(
      "select account_id, profile from public.petsy_sitter_profiles where account_id = $1",
      [accountId],
    );
    response.json({ sitter: result.rows[0]?.profile ?? null });
  });

  app.put("/v1/me/sitter/draft", async (request, response) => {
    const parsed = sitterDraftSchema.safeParse(request.body);
    if (!parsed.success) { response.status(422).json({ error: "Review the sitter draft details." }); return; }
    const accountId = response.locals.userId as string;
    const result = await inTransaction(pool, async (client) => {
      const application = await client.query<{ application_status: string }>(
        `select application_status from public.petsy_provider_applications
         where applicant_id = $1 order by created_at desc limit 1 for update`, [accountId]);
      if (!application.rows[0] || !["draft", "changes_requested"].includes(application.rows[0].application_status))
        return { status: 409, sitter: null };
      const saved = await client.query<{ profile: unknown }>(
        `update public.petsy_sitter_profiles set profile = profile || $2::jsonb, updated_at = now()
         where account_id = $1 and provider_classification = 'independent' returning profile`,
        [accountId, JSON.stringify(parsed.data)]);
      return { status: saved.rows[0] ? 200 : 403, sitter: saved.rows[0]?.profile ?? null };
    });
    response.status(result.status).json(result.status === 200 ? { sitter: result.sitter } : {
      error: result.status === 409 ? "This application cannot be edited now." :
        "An independent Pet Sitter account is required.",
    });
  });

  app.put("/v1/me/sitter", async (request, response) => {
    const accountId = response.locals.userId as string;
    const classification = await pool.query<{ provider_classification: string | null }>(
      "select provider_classification from public.petsy_sitter_profiles where account_id = $1", [accountId],
    );
    const providerClassification = classification.rows[0]?.provider_classification;
    const parsed = parseSitterProfile(request.body, providerClassification);
    if (!parsed.success) {
      response.status(422).json({ error: providerClassification === "organization"
        ? "Complete the organization profile and services." : "Complete the sitter profile and availability pattern." });
      return;
    }
    if (await providerProfileLocked(pool, accountId)) {
      response.status(409).json({ error: "This profile is locked during application review." });
      return;
    }
    if (providerClassification === "organization") {
      const access = await pool.query<{ eligible: boolean }>(
        "select public.petsy_provider_workspace_eligible($1) as eligible", [accountId]);
      if (!access.rows[0]?.eligible) {
        response.status(403).json({ error: "Complete organization review before managing your profile and services." });
        return;
      }
    }
    if (parsed.data.photoPath && !parsed.data.photoPath.startsWith(`sitter/${accountId}/`)) {
      response.status(422).json({ error: "Sitter picture must belong to your account." });
      return;
    }
    const result = await inTransaction(pool, async (client) => {
      const existing = await client.query<SitterRow>(
        "select account_id, profile from public.petsy_sitter_profiles where account_id = $1 for update",
        [accountId],
      );
      const parsedExisting = existing.rows[0] ? parseSitterProfile(existing.rows[0].profile, providerClassification) : null;
      if (parsedExisting?.success && bookingRelevant(parsedExisting.data, providerClassification) !==
        bookingRelevant(parsed.data, providerClassification)) {
        const occupied = await client.query(
          `select care_date from public.petsy_booking_occupancy
           where sitter_id = $1 and care_date >= $2::date limit 1`,
          [accountId, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" })],
        );
        if (occupied.rows.length) return { status: 409, sitter: null };
      }
      const profile = { ...existing.rows[0]?.profile, ...parsed.data,
        photoPath: parsed.data.photoPath === undefined
          ? existing.rows[0]?.profile.photoPath ?? null : parsed.data.photoPath };
      const saved = await client.query<SitterRow>(
      `insert into public.petsy_sitter_profiles (account_id, profile)
       select id, $2::jsonb from public.petsy_accounts
       where id = $1 and active_role = 'pet_sitter'
       on conflict (account_id) do update set profile = excluded.profile, updated_at = now()
       returning account_id, profile`,
      [accountId, JSON.stringify(profile)],
      );
      return { status: saved.rows[0] ? 200 : 403, sitter: saved.rows[0]?.profile ?? null };
    });
    if (result.status !== 200) {
      response.status(result.status).json({ error: result.status === 409
        ? providerClassification === "organization"
          ? "Future accepted bookings must be completed or cancelled before changing booking-relevant services."
          : "Future accepted bookings must be completed or cancelled before changing booking-relevant services or availability."
        : "A Pet Sitter account is required to save this profile." });
      return;
    }
    response.json({ sitter: result.sitter });
  });

  app.get("/v1/sitters", async (_request, response) => {
    const result = await pool.query<PublicSitterRow>(
      `select sitter.account_id, sitter.profile, sitter.provider_classification,
         status.verification_status, status.partnership_status, latest.catalog
       from public.petsy_sitter_profiles sitter
       join public.petsy_accounts account on account.id = sitter.account_id
         and account.active_role = 'pet_sitter' and not account.migration_resolution_required
       join public.petsy_provider_statuses status on status.account_id = sitter.account_id
       left join lateral (select catalog from public.petsy_provider_catalog_versions
         where provider_id = sitter.account_id order by version desc limit 1) latest on true
       where public.petsy_provider_listing_eligible(sitter.account_id)
       order by (status.partnership_status = 'active_partner') desc,
         sitter.updated_at desc, sitter.account_id`,
    );
    response.json({ sitters: result.rows.filter((row) =>
      parseSitterProfile(row.profile, row.provider_classification).success).map(toSitter) });
  });

  app.get("/v1/sitter-availability", async (_request, response) => {
    const result = await pool.query<AvailabilityRow>(
      `select availability.account_id, availability.care_date::text as date,
         availability.closed, availability.time_range as range,
         availability.override_type as "overrideType", availability.time_ranges as ranges
       from public.petsy_sitter_availability availability
       join public.petsy_sitter_profiles sitter on sitter.account_id = availability.account_id
       where availability.care_date >= (now() at time zone 'Asia/Manila')::date
         and public.petsy_provider_public_eligible(availability.account_id)
         and (availability.closed is not null or availability.time_range is not null or availability.override_type is not null)
       order by availability.account_id, availability.care_date`,
    );
    response.json({ availability: result.rows.map((row) => ({
      sitterId: sitterId(row.account_id), date: row.date, closed: row.closed,
      range: row.range ?? (row.overrideType === "custom" ? row.ranges?.[0] ?? null : null),
      ...(row.overrideType ? { overrideType: row.overrideType, ranges: row.ranges } : {}),
    })) });
  });

  app.get("/v1/me/sitter/availability", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<AvailabilityRow>(
      `select account_id, care_date::text as date, closed, time_range as range,
         override_type as "overrideType", time_ranges as ranges
       from public.petsy_sitter_availability
       where account_id = $1 and care_date >= (now() at time zone 'Asia/Manila')::date
       order by care_date`, [accountId],
    );
    response.json({ availability: result.rows.map((row) => ({
      sitterId: sitterId(row.account_id), date: row.date, closed: row.closed,
      range: row.range ?? (row.overrideType === "custom" ? row.ranges?.[0] ?? null : null),
      ...(row.overrideType ? { overrideType: row.overrideType, ranges: row.ranges } : {}),
    })) });
  });

  app.put("/v1/me/sitter/availability", async (request, response) => {
    const parsed = saveDateRangesSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose valid dates and a valid time range." });
      return;
    }
    const accountId = response.locals.userId as string;
    const result = await inTransaction(pool, async (client) => {
      const allowed = await client.query(
        `select sitter.account_id from public.petsy_sitter_profiles sitter
         join public.petsy_accounts account on account.id = sitter.account_id
         where sitter.account_id = $1 and account.active_role = 'pet_sitter'
         for update of sitter`, [accountId],
      );
      if (!allowed.rows.length) return { status: 403, dates: [] as string[] };
      const occupied = await client.query(
        `select care_date from public.petsy_booking_occupancy
         where sitter_id = $1 and care_date = any($2::date[]) limit 1`,
        [accountId, parsed.data.dates],
      );
      if (occupied.rows.length) return { status: 409, dates: [] as string[] };
      const saved = await client.query<{ date: string }>(
      `insert into public.petsy_sitter_availability (account_id, care_date, closed, time_range)
       select sitter.account_id, chosen.care_date, false, $3::jsonb
       from public.petsy_sitter_profiles sitter
       join public.petsy_accounts account on account.id = sitter.account_id
       cross join unnest($2::date[]) as chosen(care_date)
       where sitter.account_id = $1 and account.active_role = 'pet_sitter'
       on conflict (account_id, care_date) do update
         set closed = false, time_range = excluded.time_range,
             override_type = null, time_ranges = null, updated_at = now()
       returning care_date::text as date`,
      [accountId, parsed.data.dates, JSON.stringify(parsed.data.range)],
      );
      return { status: 200, dates: saved.rows.map((row) => row.date) };
    });
    if (result.status !== 200) {
      response.status(result.status).json({ error: result.status === 409
        ? "Booked dates cannot be changed." : "Save a Pet Sitter listing first." });
      return;
    }
    response.json({ dates: result.dates, range: parsed.data.range });
  });

  app.put("/v1/me/sitter/availability/:date", async (request, response) => {
    const date = request.params.date;
    const override = saveDateOverrideSchema.safeParse(request.body);
    const legacy = setDateClosedSchema.safeParse(request.body);
    const modernRequest = !!request.body && typeof request.body === "object" && "mode" in request.body;
    if (typeof date !== "string" || !careDateSchema.safeParse(date).success ||
        (modernRequest ? !override.success : !legacy.success)) {
      response.status(422).json({ error: "Choose a valid date and availability state." });
      return;
    }
    const accountId = response.locals.userId as string;
    const status = await inTransaction(pool, async (client) => {
      const allowed = await client.query(
        `select sitter.account_id from public.petsy_sitter_profiles sitter
         join public.petsy_accounts account on account.id = sitter.account_id
         where sitter.account_id = $1 and account.active_role = 'pet_sitter'
         for update of sitter`, [accountId],
      );
      if (!allowed.rows.length) return 403;
      const occupied = await client.query(
        `select care_date from public.petsy_booking_occupancy
         where sitter_id = $1 and care_date = $2::date limit 1`, [accountId, date],
      );
      if (occupied.rows.length) return 409;
      if (override.success && override.data.mode === "weekly") {
        await client.query(
          "delete from public.petsy_sitter_availability where account_id = $1 and care_date = $2::date",
          [accountId, date],
        );
        return 200;
      }
      if (override.success) {
        const custom = override.data.mode === "custom";
        const saved = await client.query<{ date: string }>(
          `insert into public.petsy_sitter_availability
             (account_id, care_date, closed, time_range, override_type, time_ranges)
           select sitter.account_id, $2::date, $3::boolean, null, $4, $5::jsonb
           from public.petsy_sitter_profiles sitter
           join public.petsy_accounts account on account.id = sitter.account_id
           where sitter.account_id = $1 and account.active_role = 'pet_sitter'
           on conflict (account_id, care_date) do update
             set closed = excluded.closed, time_range = null,
                 override_type = excluded.override_type, time_ranges = excluded.time_ranges,
                 updated_at = now()
           returning care_date::text as date`,
          [accountId, date, !custom, override.data.mode,
            override.data.mode === "custom" ? JSON.stringify(override.data.windows) : null],
        );
        return saved.rows[0] ? 200 : 403;
      }
      const saved = await client.query<{ date: string }>(
      `insert into public.petsy_sitter_availability (account_id, care_date, closed)
       select sitter.account_id, $2::date, $3::boolean
       from public.petsy_sitter_profiles sitter
       join public.petsy_accounts account on account.id = sitter.account_id
       where sitter.account_id = $1 and account.active_role = 'pet_sitter'
       on conflict (account_id, care_date) do update
         set closed = excluded.closed, override_type = null, time_ranges = null, updated_at = now()
       returning care_date::text as date`,
      [accountId, date, legacy.data!.closed],
      );
      return saved.rows[0] ? 200 : 403;
    });
    if (status !== 200) {
      response.status(status).json({ error: status === 409
        ? "Booked dates cannot be changed." : "Save a Pet Sitter listing first." });
      return;
    }
    response.json(override.success ? { date, ...override.data } : { date, closed: legacy.data!.closed });
  });
}
