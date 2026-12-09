import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { legacyBookableCatalogService, providerCatalogSchema } from "../catalog/model.js";
import {
  enqueueForAccount,
  type EmailNotifications,
} from "../../infrastructure/emailNotifications.js";
import { parseSitterProfile, sitterPaymentInfoSchema, type SitterInput } from "../sitters/schema.js";
import {
  bookableSlotsForDate,
  bookingRequestSchema,
  bookingScheduleEntries,
  bookingStatusSchema,
  configuredServiceDuration,
  effectiveRanges,
  followingDate,
  manilaClock,
  overnightStayOptions,
  sitterRatingSchema,
  slotFitsReservations,
  slotRequestSchema,
  validateBookingAgainstSitter,
  type BookingDetails,
  type DateOverride,
  type ReservedAppointment,
} from "./rules.js";

type BookingRow = {
  owner_quote_state?: "review" | "approved" | "declined" | "revision_requested" | null;
  id: string;
  owner_id: string;
  sitter_id: string;
  revision: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "completed";
  details: BookingDetails;
  created_at: Date | string;
  completed_at: Date | string | null;
  rating_score: number | null;
  rating_comment: string | null;
  rated_at: Date | string | null;
};
type OwnerRow = {
  name: string;
  email: string;
  address: string;
  pets: Record<string, unknown>[];
};
type SitterRow = { profile: SitterInput; provider_classification?: "independent" | "organization" };
type OverrideRow = DateOverride;
type ReservationRow = {
  booking_id?: string;
  starts_at: Date | string;
  ends_at: Date | string;
  service_name: string;
  pet_count: number | string;
};
type OccupiedRow = { date: string };
const columns =
  "id, owner_id, sitter_id, revision, status, details, created_at, completed_at, rating_score, rating_comment, rated_at";
const estimateSnapshotSchema = z.object({
  providerId: z.uuid(), serviceId: z.uuid(), catalogVersion: z.number().int().positive(),
  dates: z.array(z.iso.date()),
  duration: z.object({ value: z.number().positive(), unit: z.enum(["minute", "hour", "day", "night"]) }).nullable(),
  visitsPerDate: z.number().int().positive().nullable(),
  pets: z.array(z.object({ id: z.uuid(), weightKg: z.number().positive().nullable(),
    sizeCategory: z.enum(["Small", "Medium", "Large", "XL/Giant"]).nullable().optional() })),
  lines: z.array(z.object({ amountCentavos: z.number().int().nonnegative().safe() }).passthrough()).min(1),
  totalCentavos: z.number().int().nonnegative().safe(),
}).passthrough().refine((snapshot) =>
  snapshot.lines.reduce((total, line) => total + BigInt(line.amountCentavos), 0n) ===
    BigInt(snapshot.totalCentavos), "Estimate lines do not match the total.");
const quoteScheduleSchema = z.object({
    dates: z.array(z.iso.date()).min(1).max(60).refine((dates) => new Set(dates).size === dates.length),
    timePreference: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    timePreferences: z.record(z.iso.date(), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).optional(),
    checkOutTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    durationMinutes: z.number().int().min(1).max(1440),
  }).superRefine((schedule, context) => {
    if (schedule.timePreferences && (Object.keys(schedule.timePreferences).length !== schedule.dates.length ||
      schedule.dates.some((date) => !schedule.timePreferences?.[date])))
      context.addIssue({ code: "custom", path: ["timePreferences"], message: "Choose a time for every proposed date." });
  });
const quoteInputSchema = z.object({
  schedule: quoteScheduleSchema,
  lineItems: z.array(z.object({
    kind: z.enum(["service", "size", "additional_pet", "transportation", "meet_greet", "add_on", "custom", "discount"]),
    label: z.string().trim().min(1).max(120),
    amountCentavos: z.number().int().nonnegative().safe(),
    quantity: z.number().positive().finite().optional(),
    unit: z.string().trim().max(40).optional(),
    explanation: z.string().trim().max(500).optional(),
    discountMethod: z.enum(["flat", "percentage"]).optional(),
    discountPercentBasisPoints: z.number().int().min(1).max(10000).optional(),
  })).min(1).max(40),
  explanation: z.string().trim().max(1000).default(""),
}).superRefine((input, context) => {
  let total = 0n;
  let chargeSubtotal = 0n;
  let discountSeen = false;
  let discountCount = 0;
  input.lineItems.forEach((item, index) => {
    if (item.kind === "discount") {
      discountSeen = true;
      discountCount += 1;
      total -= BigInt(item.amountCentavos);
      if (item.discountMethod === "percentage") {
        if (item.discountPercentBasisPoints === undefined) {
          context.addIssue({ code: "custom", path: ["lineItems", index, "discountPercentBasisPoints"],
            message: "A percentage discount needs a rate." });
        } else {
          const expected = (chargeSubtotal * BigInt(item.discountPercentBasisPoints) + 5000n) / 10000n;
          if (expected !== BigInt(item.amountCentavos))
            context.addIssue({ code: "custom", path: ["lineItems", index, "amountCentavos"],
              message: "The percentage discount must match the pre-discount charge subtotal." });
        }
      } else if (item.discountPercentBasisPoints !== undefined) {
        context.addIssue({ code: "custom", path: ["lineItems", index, "discountPercentBasisPoints"],
          message: "A flat discount cannot include a percentage rate." });
      }
    } else {
      if (discountSeen)
        context.addIssue({ code: "custom", path: ["lineItems", index], message: "Charges must appear before the discount." });
      if (item.discountMethod !== undefined || item.discountPercentBasisPoints !== undefined)
        context.addIssue({ code: "custom", path: ["lineItems", index], message: "Discount details are only valid on a discount line." });
      chargeSubtotal += BigInt(item.amountCentavos);
      total += BigInt(item.amountCentavos);
    }
  });
  if (discountCount > 1)
    context.addIssue({ code: "custom", path: ["lineItems"], message: "A quotation can include one discount." });
  if (total < 0n || total > BigInt(Number.MAX_SAFE_INTEGER))
    context.addIssue({ code: "custom", path: ["lineItems"],
      message: "Quotation total must be non-negative and within the supported range." });
});
const quoteDecisionSchema = z.object({
  action: z.enum(["approved", "declined", "revision_requested"]),
  note: z.string().trim().max(1000).default(""),
  proposedSchedule: quoteScheduleSchema.optional(),
}).refine(({ action, proposedSchedule }) => !proposedSchedule || action === "revision_requested");
function selectedDurationMinutes(details: BookingDetails) {
  if (details.overnightStay) return undefined;
  const snapshot = details.pricingSnapshot && typeof details.pricingSnapshot === "object"
    ? details.pricingSnapshot as { duration?: { value: number; unit: string } | null } : null;
  const duration = snapshot?.duration;
  if (!duration) return details.serviceDurationMinutes;
  return duration.unit === "minute" ? duration.value
    : duration.unit === "hour" ? duration.value * 60
      : duration.unit === "day" ? duration.value * 1440 : undefined;
}
function validateQuoteSchedule(schedule: z.infer<typeof quoteScheduleSchema>, details: BookingDetails) {
  if (schedule.dates.some((date) => date < manilaClock().today))
    throw new BookingError(422, "Proposed dates must be today or later.");
  if (details.overnightStay && (schedule.timePreferences || !schedule.checkOutTime ||
    [...schedule.dates].sort().some((date, index, dates) => index > 0 && followingDate(dates[index - 1]) !== date)))
    throw new BookingError(422, "Overnight proposals must use consecutive nights and one check-in/check-out time.");
  const duration = selectedDurationMinutes(details);
  if (duration && schedule.durationMinutes !== duration)
    throw new BookingError(422, "The proposed duration must match the selected service duration.");
}
const reservationsSql = `select entry.booking_id::text as booking_id, entry.starts_at, entry.ends_at, entry.service_name,
  coalesce((booking.details->>'petCount')::integer, 1) as pet_count
  from public.petsy_booking_schedule_entries entry
  join public.petsy_bookings booking on booking.id = entry.booking_id
  where booking.sitter_id = $1 and booking.status in ('accepted', 'completed')`;
const legacyOccupiedSql = `select distinct occupied.care_date::text as date
  from public.petsy_booking_occupancy occupied
  join public.petsy_bookings booking on booking.id = occupied.booking_id
  where occupied.sitter_id = $1 and occupied.care_date = any($2::date[])
    and booking.status in ('accepted', 'completed')
    and not exists (select 1 from public.petsy_booking_schedule_entries entry
      where entry.booking_id = occupied.booking_id)`;

function reservedAppointments(rows: ReservationRow[]): ReservedAppointment[] {
  const grouped = new Map<string, ReservedAppointment>();
  rows.forEach((row, index) => {
    const key =
      row.service_name === "Overnight care" && row.booking_id
        ? row.booking_id
        : String(index);
    const startsAt = new Date(row.starts_at).toISOString();
    const endsAt = new Date(row.ends_at).toISOString();
    const previous = grouped.get(key);
    grouped.set(key, {
      startsAt:
        previous && previous.startsAt < startsAt ? previous.startsAt : startsAt,
      endsAt: previous && previous.endsAt > endsAt ? previous.endsAt : endsAt,
      serviceName: row.service_name,
      petCount: Number(row.pet_count),
    });
  });
  return [...grouped.values()];
}

class BookingError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function replyError(response: import("express").Response, error: unknown) {
  if (error instanceof BookingError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "23505"
  ) {
    response.status(409).json({
      error:
        "That appointment could not be reserved. Refresh and choose another time.",
    });
    return;
  }
  throw error;
}

const dateOverrides = async (
  client: pg.PoolClient,
  sitterId: string,
  dates: string[],
) => {
  const result = await client.query<OverrideRow>(
    `select care_date::text as date, closed, time_range as range,
       override_type as "overrideType", time_ranges as ranges
     from public.petsy_sitter_availability where account_id = $1 and care_date = any($2::date[])`,
    [sitterId, dates],
  );
  return new Map(result.rows.map((row) => [row.date, row]));
};

type ScheduleEntry = ReturnType<typeof bookingScheduleEntries>[number];
type StoredScheduleEntry = Omit<ScheduleEntry, "starts_at" | "ends_at"> & {
  booking_id?: string;
  starts_at: Date | string;
  ends_at: Date | string;
};
const scheduleColumns = `booking_id::text as booking_id, care_date::text as care_date,
  starts_at, ends_at, service_name, duration_minutes, rate_amount, rate_unit`;

async function insertScheduleEntries(
  client: pg.PoolClient,
  bookingId: string,
  entries: ScheduleEntry[],
) {
  if (
    !entries.length ||
    new Set(entries.map((entry) => entry.care_date)).size !== entries.length
  )
    throw new BookingError(
      422,
      "Choose one valid appointment for every care date.",
    );
  try {
    const inserted = await client.query<{ care_date: string }>(
      `insert into public.petsy_booking_schedule_entries
         (booking_id, care_date, starts_at, ends_at, service_name, duration_minutes, rate_amount, rate_unit)
       select $1::uuid, entry.care_date::date, entry.starts_at::timestamptz,
         entry.ends_at::timestamptz, entry.service_name, entry.duration_minutes,
         entry.rate_amount, entry.rate_unit
       from jsonb_to_recordset($2::jsonb) as entry(
         care_date text, starts_at text, ends_at text, service_name text,
         duration_minutes integer, rate_amount integer, rate_unit text)
       returning care_date::text as care_date`,
      [bookingId, JSON.stringify(entries)],
    );
    const expectedDates = entries.map((entry) => entry.care_date).sort();
    if (
      inserted.rows.length !== entries.length ||
      inserted.rows
        .map((row) => row.care_date)
        .sort()
        .some((date, index) => date !== expectedDates[index])
    )
      throw new BookingError(
        422,
        "The complete appointment schedule could not be saved. Try again.",
      );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      ["23502", "23505", "23514", "22007", "22008", "22P02"].includes(
        String(error.code),
      )
    )
      throw new BookingError(
        422,
        "One or more appointments could not be saved. Review the schedule and try again.",
      );
    throw error;
  }
}

function sameScheduleEntry(
  actual: StoredScheduleEntry,
  expected: ScheduleEntry,
) {
  return (
    actual.care_date === expected.care_date &&
    new Date(actual.starts_at).toISOString() === expected.starts_at &&
    new Date(actual.ends_at).toISOString() === expected.ends_at &&
    actual.service_name === expected.service_name &&
    actual.duration_minutes === expected.duration_minutes &&
    actual.rate_amount === expected.rate_amount &&
    actual.rate_unit === expected.rate_unit
  );
}

function toBooking(
  row: BookingRow,
  viewerId: string,
  schedule: StoredScheduleEntry[] = [],
) {
  const { sitterId: _sitterId, ...details } = row.details;
  return {
    ...details,
    scheduleEntries: schedule.map((entry) => ({
      date: entry.care_date,
      startsAt: new Date(entry.starts_at).toISOString(),
      endsAt: new Date(entry.ends_at).toISOString(),
      serviceName: entry.service_name,
      durationMinutes: entry.duration_minutes,
      rateAmount: entry.rate_amount,
      rateUnit: entry.rate_unit,
    })),
    id: row.id,
    ownerQuoteState: row.owner_quote_state ?? undefined,
    revision: row.revision,
    sitterId: `sitter-${row.sitter_id}`,
    ownerAccountId: row.owner_id === viewerId ? row.owner_id : undefined,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    completedAt: row.completed_at
      ? new Date(row.completed_at).toISOString()
      : undefined,
    rating:
      row.rating_score !== null && row.rated_at
        ? {
            score: row.rating_score,
            comment: row.rating_comment ?? "",
            createdAt: new Date(row.rated_at).toISOString(),
          }
        : undefined,
  };
}

export function registerBookingRoutes(
  app: Express,
  pool: pg.Pool,
  notifications: EmailNotifications,
) {
  app.post("/v1/sitter-slots", async (request, response) => {
    const parsed = slotRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({
        error: "Choose a sitter, service, valid dates, and pet count.",
      });
      return;
    }
    const { sitterId, serviceName, dates, petCount, overnightStay } =
      parsed.data;
    const accountId = sitterId.slice("sitter-".length);
    const sitter = await pool.query<SitterRow>(
      `select sitter.profile, sitter.provider_classification from public.petsy_sitter_profiles sitter
       join public.petsy_accounts account on account.id = sitter.account_id
         and account.active_role = 'pet_sitter' and not account.migration_resolution_required
       where sitter.account_id = $1 and sitter.provider_classification in ('independent', 'organization')
         and public.petsy_provider_public_eligible(sitter.account_id)`,
      [accountId],
    );
    const parsedProfile = parseSitterProfile(sitter.rows[0]?.profile, sitter.rows[0]?.provider_classification);
    if (!parsedProfile.success) {
      response.status(404).json({ error: "Sitter unavailable." });
      return;
    }
    const profile = parsedProfile.data;
    const service = profile.listing.services.find(
      (item) => item.name === serviceName,
    );
    if (!service) {
      response
        .status(422)
        .json({ error: "This sitter does not offer the selected service." });
      return;
    }
    const allDates = [
      ...new Set(dates.flatMap((date) => [date, followingDate(date)])),
    ];
    const [overrides, legacy, reserved] = await Promise.all([
      pool.query<OverrideRow>(
        `select care_date::text as date, closed, time_range as range,
           override_type as "overrideType", time_ranges as ranges
         from public.petsy_sitter_availability where account_id = $1 and care_date = any($2::date[])`,
        [accountId, allDates],
      ),
      pool.query<OccupiedRow>(legacyOccupiedSql, [accountId, allDates]),
      pool.query<ReservationRow>(reservationsSql, [accountId]),
    ]);
    const byDate = new Map(overrides.rows.map((row) => [row.date, row]));
    const occupiedDates = new Set(legacy.rows.map((row) => row.date));
    const reservations = reservedAppointments(reserved.rows);
    const clock = manilaClock();
    const stayOptions =
      overnightStay && serviceName === "Overnight care"
        ? overnightStayOptions(
            profile,
            dates,
            byDate,
            petCount,
            reservations,
            occupiedDates,
            clock,
          )
        : undefined;
    response.json({
      today: clock.today,
      service: {
        price: service.price,
        unit: service.unit,
        durationMinutes: configuredServiceDuration(service),
      },
      ...(stayOptions
        ? {
            stay: {
              checkoutDate: followingDate([...dates].sort().at(-1)!),
              options: stayOptions,
            },
          }
        : {}),
      availability: dates.map((date) => {
        const options =
          serviceName === "Overnight care"
            ? overnightStayOptions(
                profile,
                [date],
                byDate,
                petCount,
                reservations,
                occupiedDates,
                clock,
                1,
              )
            : [];
        const slots =
          serviceName === "Overnight care"
            ? [
                ...new Map(
                  options.map((option) => [option.checkIn, option]),
                ).values(),
              ].map((option) => ({
                start: option.checkIn,
                end: option.checkOut,
                overnight: true,
              }))
            : bookableSlotsForDate(
                profile,
                serviceName,
                date,
                byDate.get(date),
                petCount,
                occupiedDates,
                clock,
              ).filter((slot) =>
                slotFitsReservations(
                  profile,
                  serviceName,
                  date,
                  slot,
                  petCount,
                  reservations,
                ),
              );
        const config = service.scheduling?.overnightAvailability;
        return {
          date,
          slots,
          windows:
            serviceName === "Overnight care" && config
              ? [{ ...config.checkIn, overnight: false }]
              : effectiveRanges(profile, date, byDate.get(date)),
        };
      }),
    });
  });

  app.get("/v1/bookings/revision", async (_request, response) => {
    const userId = response.locals.userId as string;
    // Sequence values are assigned before commit; a later commit can have a lower value.
    const result = await pool.query<{ revision: string; count: string }>(
      `select coalesce(sum(revision), 0)::text as revision, count(*)::text as count
       from public.petsy_bookings where owner_id = $1 or sitter_id = $1`,
      [userId],
    );
    response.json({
      revision: result.rows[0]?.revision ?? "0",
      count: Number(result.rows[0]?.count ?? 0),
    });
  });

  app.get("/v1/bookings", async (_request, response) => {
    const userId = response.locals.userId as string;
    const result = await pool.query<BookingRow>(
      `select ${columns}, case when owner_id = $1 and status = 'pending' then (
         select coalesce((select response.action from public.petsy_booking_quote_responses response
           where response.quote_id = quote.id and response.actor_id = $1
           order by response.created_at desc, response.id desc limit 1), 'review')
         from public.petsy_booking_quotes quote where quote.booking_id = booking.id
         order by quote.version desc limit 1
       ) end as owner_quote_state from public.petsy_bookings booking
       where owner_id = $1 or sitter_id = $1 order by created_at desc, id desc`,
      [userId],
    );
    const schedule = result.rows.length
      ? await pool.query<StoredScheduleEntry>(
          `select ${scheduleColumns} from public.petsy_booking_schedule_entries
       where booking_id = any($1::uuid[]) order by booking_id, care_date`,
          [result.rows.map((row) => row.id)],
        )
      : { rows: [] };
    const byBooking = new Map<string, StoredScheduleEntry[]>();
    for (const entry of schedule.rows) {
      const rows = byBooking.get(entry.booking_id!) ?? [];
      rows.push(entry);
      byBooking.set(entry.booking_id!, rows);
    }
    const revision = result.rows
      .reduce((total, row) => total + BigInt(row.revision), 0n)
      .toString();
    response.json({
      bookings: result.rows.map((row) =>
        toBooking(row, userId, byBooking.get(row.id)),
      ),
      revision,
      count: result.rows.length,
    });
  });

  app.get("/v1/sitter-occupancy", async (_request, response) => {
    const result = await pool.query<{ sitter_id: string; date: string }>(
      `select distinct sitter_id, care_date::text as date from public.petsy_booking_occupancy
       where care_date >= (now() at time zone 'Asia/Manila')::date
         and public.petsy_provider_public_eligible(sitter_id)
       order by sitter_id, care_date::text`,
    );
    response.json({
      occupancy: result.rows.map((row) => ({
        sitterId: `sitter-${row.sitter_id}`,
        date: row.date,
      })),
    });
  });

  app.get("/v1/me/sitter/occupancy", async (_request, response) => {
    const accountId = response.locals.userId as string;
    const result = await pool.query<{ date: string }>(
      `select distinct occupied.care_date::text as date
       from public.petsy_booking_occupancy occupied
       join public.petsy_bookings booking on booking.id = occupied.booking_id
       where occupied.sitter_id = $1 and booking.status in ('accepted', 'completed')
         and occupied.care_date >= (now() at time zone 'Asia/Manila')::date
       order by date`, [accountId],
    );
    response.json({ occupancy: result.rows.map((row) => ({
      sitterId: `sitter-${accountId}`, date: row.date,
    })) });
  });

  app.get("/v1/sitter-ratings", async (_request, response) => {
    const result = await pool.query<{
      sitter_id: string;
      average: string;
      count: string;
    }>(
      `select sitter_id, avg(rating_score)::text as average, count(*)::text as count
       from public.petsy_bookings where rating_score is not null
         and public.petsy_provider_listing_eligible(sitter_id) group by sitter_id`,
    );
    response.json({
      ratings: result.rows.map((row) => ({
        sitterId: `sitter-${row.sitter_id}`,
        average: Number(row.average),
        count: Number(row.count),
      })),
    });
  });

  app.get("/v1/sitters/:id/reviews", async (request, response) => {
    const providerId = typeof request.params.id === "string" && request.params.id.startsWith("sitter-")
      ? request.params.id.slice("sitter-".length) : "";
    if (!z.uuid().safeParse(providerId).success) {
      response.status(404).json({ error: "Provider unavailable" });
      return;
    }
    const result = await pool.query<{ id: string; rating_score: number; rating_comment: string | null;
      reviewed_at: Date | string }>(
      `select id, rating_score, rating_comment, coalesce(rated_at, created_at) as reviewed_at
       from public.petsy_bookings where sitter_id = $1 and status = 'completed'
         and rating_score is not null and public.petsy_provider_listing_eligible(sitter_id)
       order by reviewed_at desc, id desc limit 20`, [providerId],
    );
    response.json({ reviews: result.rows.map((row) => ({
      id: row.id, score: row.rating_score, comment: row.rating_comment ?? "",
      createdAt: new Date(row.reviewed_at).toISOString(),
    })) });
  });

  app.post("/v1/bookings", async (request, response) => {
    const parsed = bookingRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response
        .status(422)
        .json({ error: "Choose valid care dates, a service, and a time." });
      return;
    }
    const userId = response.locals.userId as string;
    const input = parsed.data;
    if (input.serviceName === "Overnight care" && !input.overnightStay) {
      response.status(422).json({
        error:
          "Choose a continuous overnight stay with check-in and check-out.",
      });
      return;
    }
    const sitterId = input.sitterId.slice("sitter-".length);
    try {
      const row = await inTransaction(pool, async (client) => {
        const owner = await client.query<OwnerRow>(
          `select profile.name, profile.email, profile.address,
             coalesce((select jsonb_agg(pet.profile order by pet.position)
               from public.petsy_pets pet where pet.owner_id = profile.account_id), '[]'::jsonb) as pets
           from public.petsy_owner_profiles profile
           join public.petsy_accounts account on account.id = profile.account_id
           where profile.account_id = $1 and account.active_role = 'pet_owner'
           for update of profile`,
          [userId],
        );
        if (!owner.rows[0])
          throw new BookingError(
            403,
            "Complete your owner profile before requesting care.",
          );
        if (sitterId === userId)
          throw new BookingError(
            403,
            "You cannot book your own sitter listing.",
          );
        const sitter = await client.query<SitterRow>(
          `select sitter.profile, sitter.provider_classification from public.petsy_sitter_profiles sitter
           join public.petsy_accounts account on account.id = sitter.account_id
             and account.active_role = 'pet_sitter' and not account.migration_resolution_required
           join public.petsy_provider_statuses state on state.account_id = sitter.account_id
           where sitter.account_id = $1 and sitter.provider_classification in ('independent', 'organization')
             and public.petsy_provider_public_eligible(sitter.account_id)
           for update of sitter, state`,
          [sitterId],
        );
        if (!sitter.rows[0]) throw new BookingError(404, "Sitter unavailable.");
        const organization = sitter.rows[0].provider_classification === "organization";
        const parsedProfile = parseSitterProfile(sitter.rows[0].profile, sitter.rows[0].provider_classification);
        if (!parsedProfile.success) throw new BookingError(404, "Sitter unavailable.");
        const profile = parsedProfile.data;
        let catalogVersion: number | null = null;
        let catalogBaseRate: number | null = null;
        const catalogRows = await client.query<{ catalog: unknown }>(
          `select catalog from public.petsy_provider_catalog_versions
           where provider_id = $1 order by version desc limit 1`, [sitterId],
        );
        const catalog = providerCatalogSchema.safeParse(catalogRows.rows[0]?.catalog);
        if (catalogRows.rows[0] && !catalog.success)
          throw new BookingError(503, "Provider pricing needs review.");
        if (!input.catalogServiceId && catalog.success && catalog.data.services.some((item) =>
            item.active && item.name === input.serviceName))
          throw new BookingError(409, "Choose this service from the current provider catalog.");
        if (input.catalogServiceId) {
          const selected = catalog.success && catalog.data.services.find((item) =>
            item.id === input.catalogServiceId && item.name === input.serviceName);
          if (!selected || !legacyBookableCatalogService(selected, profile) ||
              selected.advertisedPrice?.method !== "fixed")
            throw new BookingError(409, "This service changed. Return to the provider profile and choose it again.");
          if (!input.estimateId)
            throw new BookingError(409, "Review the current provider estimate before requesting care.");
          catalogVersion = catalog.data.version;
          catalogBaseRate = selected.advertisedPrice.amountCentavos / 100;
        }
        const dates = [...input.dates].sort();
        const primaryTime =
          input.timePreferences?.[dates[0]] ?? input.timePreference;
        const allDates = [
          ...new Set(dates.flatMap((date) => [date, followingDate(date)])),
        ];
        const overrides = organization ? new Map<string, DateOverride>() : await dateOverrides(client, sitterId, allDates);
        const ownerPets = owner.rows[0].pets;
        const selectedPetIndices =
          input.selectedPetIndices ?? ownerPets.map((_, index) => index);
        if (selectedPetIndices.some((index) => index >= ownerPets.length))
          throw new BookingError(422, "Choose pets from your saved profile.");
        const pets = selectedPetIndices.map((index) => {
          const {
            imageUri: _imageUri,
            photoPath: _photoPath,
            ...pet
          } = ownerPets[index];
          return pet;
        });
        let pricingSnapshot: z.infer<typeof estimateSnapshotSchema> | undefined;
        if (input.estimateId) {
          const savedEstimate = await client.query<{ snapshot: unknown }>(
            `select snapshot from public.petsy_provider_price_estimates
             where id = $1 and owner_id = $2 and provider_id = $3 and service_id = $4`,
            [input.estimateId, userId, sitterId, input.catalogServiceId],
          );
          const parsedEstimate = estimateSnapshotSchema.safeParse(savedEstimate.rows[0]?.snapshot);
          if (!parsedEstimate.success || parsedEstimate.data.providerId !== sitterId ||
              parsedEstimate.data.serviceId !== input.catalogServiceId ||
              parsedEstimate.data.catalogVersion !== catalogVersion ||
              JSON.stringify([...parsedEstimate.data.dates].sort()) !== JSON.stringify(dates))
            throw new BookingError(409, "The price estimate changed. Refresh it before requesting care.");
          const bookedService = profile.listing.services.find((item) => item.name === input.serviceName)!;
          const duration = parsedEstimate.data.duration;
          const durationMinutes = duration?.unit === "hour" ? duration.value * 60
            : duration?.unit === "minute" ? duration.value : null;
          if (input.overnightStay ||
              parsedEstimate.data.visitsPerDate !== null && parsedEstimate.data.visitsPerDate !== 1 ||
              duration && durationMinutes !== configuredServiceDuration(bookedService))
            throw new BookingError(409, "The estimate quantity does not match this request.");
          const selectedRows = await client.query<{ id: string; position: number; profile: { weightKg?: number | null; sizeCategory?: string | null } }>(
            `select id, position, profile from public.petsy_pets
             where owner_id = $1 and position = any($2::integer[]) for share`,
            [userId, selectedPetIndices],
          );
          const matchingPets = selectedRows.rows.length === pets.length &&
            selectedRows.rows.every((row) => parsedEstimate.data.pets.some((pet) =>
              pet.id === row.id && pet.weightKg === (row.profile.weightKg ?? null) &&
              (pet.sizeCategory ?? null) === (row.profile.sizeCategory ?? null)));
          if (!matchingPets || parsedEstimate.data.pets.length !== pets.length)
            throw new BookingError(409, "Pet details changed. Refresh the estimate before requesting care.");
          pricingSnapshot = parsedEstimate.data;
        }
        const service = profile.listing.services.find(
          (item) => item.name === input.serviceName,
        )!;
        let checked: ReturnType<typeof validateBookingAgainstSitter>;
        if (organization) {
          if (!service || dates.some((date) => date < manilaClock().today))
            throw new BookingError(422, "Choose valid future dates for a provider service.");
          if (input.overnightStay && dates.length > profile.listing.longStayNights)
            throw new BookingError(422, "This stay exceeds the provider's night limit.");
          if (input.serviceName === "Overnight care" && dates.length > 1 &&
            [...dates].sort().some((date, index, sorted) => index > 0 && followingDate(sorted[index - 1]) !== date))
            throw new BookingError(422, "Choose consecutive requested dates for overnight care.");
          if (service.scheduling?.durationMinutes && service.scheduling.durationMinutes < 1)
            throw new BookingError(422, "This service has an invalid duration.");
          checked = { occupied: [] };
        } else {
          const reserved = await client.query<ReservationRow>(reservationsSql, [sitterId]);
          const legacy = await client.query<OccupiedRow>(legacyOccupiedSql, [sitterId, allDates]);
          checked = validateBookingAgainstSitter(
            { ...input, dates }, profile, overrides, pets.length, undefined,
            reservedAppointments(reserved.rows), new Set(legacy.rows.map((row) => row.date)));
          if (typeof checked === "string") throw new BookingError(409, checked);
        }
        const duplicate = await client.query<{ id: string }>(
          `select id from public.petsy_bookings
           where owner_id = $1 and sitter_id = $2 and status in ('pending', 'accepted')
             and details->>'serviceName' = $3 and details->>'timePreference' = $4
             and details->'dates' = $5::jsonb
             and coalesce(details->'selectedPetIndices', '[]'::jsonb) = $6::jsonb
             and coalesce(details->'timePreferences', '{}'::jsonb) = $7::jsonb
             and coalesce(details->>'checkOutTime', '') = $8
           limit 1`,
          [
            userId,
            sitterId,
            input.serviceName,
            primaryTime,
            JSON.stringify(dates),
            JSON.stringify(input.selectedPetIndices ?? []),
            JSON.stringify(input.timePreferences ?? {}),
            input.checkOutTime ?? "",
          ],
        );
        if (duplicate.rows.length)
          throw new BookingError(
            409,
            "You already sent this request. Check your bookings before trying again.",
          );
        const details: BookingDetails = {
          ...input,
          dates,
          providerClassification: organization ? "organization" : "independent",
          quotationRequired: true,
          requestedSchedule: { dates, timePreference: primaryTime,
            ...(input.timePreferences ? { timePreferences: input.timePreferences } : {}),
            ...(input.checkOutTime ? { checkOutTime: input.checkOutTime } : {}),
            ...(input.schedulingFlexibility ? { schedulingFlexibility: input.schedulingFlexibility } : {}) },
          scheduleConfirmed: false,
          timePreference: primaryTime,
          sitterName: profile.name,
          ownerName: owner.rows[0].name,
          ownerAddress: owner.rows[0].address,
          ownerContact: owner.rows[0].email,
          petCount: pets.length,
          pets,
          ...(pricingSnapshot ? { pricingSnapshot } : {}),
          petDetails: pets.map((pet) => String(pet.name ?? "")).join(" · "),
          servicePrice: catalogBaseRate ?? service.price,
          serviceUnit: service.unit,
          serviceDurationMinutes: configuredServiceDuration(service),
          ...(typeof checked === "string" ? {} : {
            timeEnd: checked.timeEnd, timeEnds: checked.timeEnds, timeOvernight: checked.timeOvernight,
          }),
        };
        const saved = await client.query<BookingRow>(
          `insert into public.petsy_bookings (owner_id, sitter_id, status, details)
           values ($1, $2, 'pending', $3::jsonb) returning ${columns}`,
          [userId, sitterId, JSON.stringify(details)],
        );
        const schedule = organization ? [] : bookingScheduleEntries(details, service);
        if (!organization) await insertScheduleEntries(client, saved.rows[0].id, schedule);
        await enqueueForAccount(client, notifications, sitterId, {
          eventKey: `booking:${saved.rows[0].id}:request`,
          subject: "New Petsy booking request",
          heading: "You received a booking request",
          message: `${details.ownerName} sent a request for ${details.serviceName}.`,
          buttonLabel: "Review request",
          path: "/sitters/inbox",
        });
        await enqueueForAccount(client, notifications, userId, {
          eventKey: `booking:${saved.rows[0].id}:request-sent`,
          subject: "Your Petsy booking request was sent",
          heading: "Your request was sent",
          message: `Your request for ${details.serviceName} was sent to ${details.sitterName}.`,
          buttonLabel: "View booking",
          path: `/bookings/status/${saved.rows[0].id}`,
        });
        return { booking: saved.rows[0], schedule };
      });
      await notifications.flush();
      response
        .status(201)
        .json({ booking: toBooking(row.booking, userId, row.schedule) });
    } catch (error) {
      replyError(response, error);
    }
  });

  app.get("/v1/bookings/:id/quotes", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) { response.status(404).json({ error: "Booking unavailable." }); return; }
    const actorId = response.locals.userId as string;
    const booking = await pool.query<{ owner_id: string; sitter_id: string }>(
      `select owner_id, sitter_id from public.petsy_bookings where id = $1 and (owner_id = $2 or sitter_id = $2)`,
      [id.data, actorId]);
    if (!booking.rows[0]) { response.status(404).json({ error: "Booking unavailable." }); return; }
    const [quotes, responses] = await Promise.all([
      pool.query(`select id, version, catalog_version, schedule, line_items, total_centavos, explanation, created_at
        from public.petsy_booking_quotes where booking_id = $1 order by version`, [id.data]),
      pool.query(`select response.quote_id, response.actor_id, response.action, response.note, response.created_at, response.proposed_schedule
        from public.petsy_booking_quote_responses response where response.booking_id = $1 order by response.created_at, response.id`, [id.data]),
    ]);
    response.json({ quotes: quotes.rows.map((quote) => ({ id: quote.id, version: quote.version,
      catalogVersion: quote.catalog_version, schedule: quote.schedule, lineItems: quote.line_items,
      totalCentavos: Number(quote.total_centavos), explanation: quote.explanation, createdAt: quote.created_at })),
      responses: responses.rows.map((item) => ({ quoteId: item.quote_id, actorId: item.actor_id,
        action: item.action, note: item.note, proposedSchedule: item.proposed_schedule, createdAt: item.created_at })) });
  });

  app.get("/v1/bookings/:id/payment-info", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) { response.status(404).json({ error: "Booking unavailable." }); return; }
    const ownerId = response.locals.userId as string;
    const result = await pool.query<{ payment_info: unknown; provider_name: string; contact_email: string | null; facebook_url: string | null }>(
      `select sitter.profile->'paymentInfo' as payment_info,
         sitter.profile->>'name' as provider_name,
         nullif(sitter.profile->>'contactEmail', '') as contact_email,
         nullif(sitter.profile->>'facebookUrl', '') as facebook_url
       from public.petsy_bookings booking
       join public.petsy_sitter_profiles sitter on sitter.account_id = booking.sitter_id
       join lateral (
         select quote.id from public.petsy_booking_quotes quote
         where quote.booking_id = booking.id order by quote.version desc limit 1
       ) latest_quote on true
       join lateral (
         select response.action from public.petsy_booking_quote_responses response
         where response.booking_id = booking.id and response.quote_id = latest_quote.id
           and response.actor_id = booking.owner_id
         order by response.created_at desc, response.id desc limit 1
       ) latest_response on latest_response.action = 'approved'
       where booking.id = $1 and booking.owner_id = $2
         and booking.status in ('pending', 'accepted', 'completed')`,
      [id.data, ownerId],
    );
    const row = result.rows[0];
    const paymentInfo = sitterPaymentInfoSchema.safeParse(row?.payment_info);
    if (!row || !paymentInfo.success || !Object.values(paymentInfo.data).some((value) => value.trim())) {
      response.status(404).json({ error: "Payment information is not available for this booking." });
      return;
    }
    response.json({ paymentInfo: paymentInfo.data, providerName: row.provider_name, contactEmail: row.contact_email,
      facebookUrl: row.facebook_url });
  });

  app.post("/v1/bookings/:id/quotes", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    const parsed = quoteInputSchema.safeParse(request.body);
    if (!id.success || !parsed.success) { response.status(422).json({ error: "Review the proposed schedule and itemized quotation." }); return; }
    const providerId = response.locals.userId as string;
    try {
      const quote = await inTransaction(pool, async (client) => {
        const bookingResult = await client.query<BookingRow>(
          `select ${columns} from public.petsy_bookings where id = $1 and sitter_id = $2 for update`, [id.data, providerId]);
        const booking = bookingResult.rows[0];
        if (!booking) throw new BookingError(404, "Booking unavailable.");
        if (booking.status !== "pending") throw new BookingError(409, "Only pending requests can receive a quotation.");
        validateQuoteSchedule(parsed.data.schedule, booking.details);
        const version = await client.query<{ version: number | null }>(
          "select max(version)::integer as version from public.petsy_booking_quotes where booking_id = $1", [id.data]);
        const totalCentavos = parsed.data.lineItems.reduce((sum, item) => sum +
          (item.kind === "discount" ? -item.amountCentavos : item.amountCentavos), 0);
        const pricingSnapshot = booking.details.pricingSnapshot && typeof booking.details.pricingSnapshot === "object"
          ? booking.details.pricingSnapshot as { catalogVersion?: number } : null;
        const catalogVersion = pricingSnapshot?.catalogVersion ?? null;
        const inserted = await client.query<{ id: string }>(
          `insert into public.petsy_booking_quotes
           (booking_id, provider_id, owner_id, version, catalog_version, schedule, line_items, total_centavos, explanation)
           values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9) returning id`,
          [id.data, providerId, booking.owner_id, (version.rows[0]?.version ?? 0) + 1, catalogVersion,
            JSON.stringify(parsed.data.schedule), JSON.stringify(parsed.data.lineItems), totalCentavos, parsed.data.explanation]);
        await client.query("update public.petsy_bookings set updated_at = now(), revision = nextval('public.petsy_booking_revision_seq') where id = $1", [id.data]);
        await client.query(`insert into public.petsy_notifications (recipient_id, recipient_role, kind, reference_id)
          values ($1, 'pet_owner', 'booking_quoted', $2)`, [booking.owner_id, id.data]);
        await enqueueForAccount(client, notifications, booking.owner_id, {
          eventKey: `booking:${id.data}:quote:${(version.rows[0]?.version ?? 0) + 1}`,
          subject: "Your Petsy booking quotation is ready", heading: "Review your booking quotation",
          message: `${booking.details.sitterName} sent a quotation and schedule for ${booking.details.serviceName}.`,
          buttonLabel: "Review quotation", path: `/bookings/status/${id.data}`,
        });
        return { id: inserted.rows[0].id, version: (version.rows[0]?.version ?? 0) + 1,
          schedule: parsed.data.schedule, lineItems: parsed.data.lineItems, totalCentavos, explanation: parsed.data.explanation };
      });
      await notifications.flush();
      response.status(201).json({ quote });
    } catch (error) { replyError(response, error); }
  });

  app.post("/v1/bookings/:id/quotes/:quoteId/respond", async (request, response) => {
    const id = z.uuid().safeParse(request.params.id);
    const quoteId = z.uuid().safeParse(request.params.quoteId);
    const parsed = quoteDecisionSchema.safeParse(request.body);
    if (!id.success || !quoteId.success || !parsed.success) { response.status(422).json({ error: "Choose a valid quotation response." }); return; }
    const ownerId = response.locals.userId as string;
    try {
      const result = await inTransaction(pool, async (client) => {
        const bookingResult = await client.query<BookingRow>(
          `select ${columns} from public.petsy_bookings where id = $1 and owner_id = $2 for update`, [id.data, ownerId]);
        const booking = bookingResult.rows[0];
        if (!booking) throw new BookingError(404, "Booking unavailable.");
        if (booking.status !== "pending") throw new BookingError(409, "This request is no longer awaiting quotation approval.");
        const quote = await client.query<{ id: string; version: number; schedule: Record<string, unknown> }>(
          `select quote.id, quote.version, quote.schedule from public.petsy_booking_quotes quote
           where quote.id = $1 and quote.booking_id = $2 and quote.owner_id = $3
             and quote.version = (select max(latest.version) from public.petsy_booking_quotes latest where latest.booking_id = $2)
           for share`, [quoteId.data, id.data, ownerId]);
        if (!quote.rows[0]) throw new BookingError(409, "This quotation has been replaced. Review the latest version.");
        const { proposedSchedule } = parsed.data;
        if (proposedSchedule) validateQuoteSchedule(proposedSchedule, booking.details);
        await client.query(`insert into public.petsy_booking_quote_responses
          (quote_id, booking_id, actor_id, action, note, proposed_schedule) values ($1, $2, $3, $4, $5, $6::jsonb)`,
          [quoteId.data, id.data, ownerId, parsed.data.action, parsed.data.note, proposedSchedule ? JSON.stringify(proposedSchedule) : null]);
        await client.query("update public.petsy_bookings set updated_at = now(), revision = nextval('public.petsy_booking_revision_seq') where id = $1", [id.data]);
        await enqueueForAccount(client, notifications, booking.sitter_id, {
          eventKey: `booking:${id.data}:quote:${quote.rows[0].version}:owner:${parsed.data.action}`,
          subject: "A Pet Owner responded to your quotation", heading: "Quotation response received",
          message: `${booking.details.ownerName} ${parsed.data.action.replaceAll("_", " ")} your quotation.`,
          buttonLabel: "Review request", path: "/sitters/inbox",
        });
        return { quoteId: quoteId.data, action: parsed.data.action };
      });
      await notifications.flush();
      response.json({ response: result });
    } catch (error) { replyError(response, error); }
  });

  app.put("/v1/bookings/:id/status", async (request, response) => {
    const id = request.params.id;
    const parsed = bookingStatusSchema.safeParse(request.body);
    if (
      typeof id !== "string" ||
      !z.uuid().safeParse(id).success ||
      !parsed.success
    ) {
      response
        .status(422)
        .json({ error: "Choose a valid booking and status." });
      return;
    }
    const userId = response.locals.userId as string;
    const status = parsed.data.status;
    try {
      const row = await inTransaction(pool, async (client) => {
        const found = await client.query<BookingRow>(
          `select ${columns} from public.petsy_bookings where id = $1 for update`,
          [id],
        );
        const current = found.rows[0];
        if (!current) throw new BookingError(404, "Booking unavailable.");
        const sitterAction = status === "accepted" || status === "declined";
        if (
          sitterAction
            ? current.sitter_id !== userId
            : current.owner_id !== userId
        )
          throw new BookingError(
            403,
            "This booking belongs to another account.",
          );
        const actor = await client.query<{ active_role: string | null }>(
          "select active_role from public.petsy_accounts where id = $1",
          [userId],
        );
        if (actor.rows[0]?.active_role !== (sitterAction ? "pet_sitter" : "pet_owner"))
          throw new BookingError(
            403,
            "This account role cannot change this booking.",
          );
        if (
          sitterAction
            ? current.status !== "pending"
            : status === "completed"
              ? current.status !== "accepted"
              : current.status !== "pending" && current.status !== "accepted"
        )
          throw new BookingError(
            409,
            "This booking can no longer change to that status.",
          );
        let acceptedDetails: BookingDetails | null = null;
        if (status === "accepted") {
          const sitter = await client.query<SitterRow>(
            "select profile from public.petsy_sitter_profiles where account_id = $1 for update",
            [current.sitter_id],
          );
          if (!sitter.rows[0])
            throw new BookingError(404, "Sitter unavailable.");
          const request = bookingRequestSchema.safeParse(current.details);
          if (!request.success)
            throw new BookingError(409, "This request is no longer valid.");
          type AcceptedQuoteRow = { id: string; version: number; schedule: {
            dates: string[]; timePreference: string; timePreferences?: Record<string, string>;
            checkOutTime?: string; durationMinutes: number;
          }; line_items: unknown; total_centavos: number };
          let quote: { rows: AcceptedQuoteRow[] };
          if (current.details.quotationRequired) quote = await client.query<AcceptedQuoteRow>(
            `select quote.id, quote.version, quote.schedule, quote.line_items, quote.total_centavos
             from public.petsy_booking_quotes quote where quote.booking_id = $1
               and quote.version = (select max(latest.version) from public.petsy_booking_quotes latest where latest.booking_id = $1)
               and (select decision.action from public.petsy_booking_quote_responses decision
                 where decision.quote_id = quote.id and decision.actor_id = $2
                 order by decision.created_at desc, decision.id desc limit 1) = 'approved'`,
            [id, current.owner_id]);
          else quote = { rows: [{ id: "legacy", version: 0, schedule: { dates: request.data.dates,
              timePreference: request.data.timePreference, timePreferences: request.data.timePreferences,
              checkOutTime: request.data.checkOutTime,
              durationMinutes: current.details.serviceDurationMinutes ?? configuredServiceDuration(
                sitter.rows[0].profile.listing.services.find((item) => item.name === current.details.serviceName)!) ?? 60 },
              line_items: null, total_centavos: 0 }] };
          if (!quote.rows[0]) throw new BookingError(409, "The customer must approve the latest quotation and schedule before confirmation.");
          const classification = await client.query<{ provider_classification: string }>(
            "select provider_classification from public.petsy_sitter_profiles where account_id = $1", [current.sitter_id]);
          const organization = classification.rows[0]?.provider_classification === "organization";
          const acceptedInput = { ...request.data, dates: quote.rows[0].schedule.dates,
            timePreference: quote.rows[0].schedule.timePreference,
            timePreferences: quote.rows[0].schedule.timePreferences,
            checkOutTime: quote.rows[0].schedule.checkOutTime };
          if (acceptedInput.dates.some((date) => date < manilaClock().today))
            throw new BookingError(409, "The approved quotation contains a past date.");
          const allDates = [
            ...new Set(
              acceptedInput.dates.flatMap((date) => [date, followingDate(date)]),
            ),
          ];
          const overrides = organization ? new Map<string, DateOverride>() : await dateOverrides(client, current.sitter_id, allDates);
          const reserved = await client.query<ReservationRow>(reservationsSql, [
            current.sitter_id,
          ]);
          const legacy = await client.query<OccupiedRow>(legacyOccupiedSql, [
            current.sitter_id,
            allDates,
          ]);
          const checked = organization ? { occupied: [] as string[] } : validateBookingAgainstSitter(
            acceptedInput, sitter.rows[0].profile, overrides, current.details.petCount,
            quote.rows[0].schedule.durationMinutes, reservedAppointments(reserved.rows),
            new Set(legacy.rows.map((row) => row.date)));
          if (typeof checked === "string") throw new BookingError(409, checked);
          if (organization && !sitter.rows[0].profile.listing.maxPetsPlus &&
              current.details.petCount > sitter.rows[0].profile.listing.maxPets)
            throw new BookingError(409, "The request exceeds the provider's pet capacity.");
          if (organization && acceptedInput.overnightStay &&
              acceptedInput.dates.length > sitter.rows[0].profile.listing.longStayNights)
            throw new BookingError(409, "The approved schedule exceeds the provider's overnight limit.");
          const service = sitter.rows[0].profile.listing.services.find(
            (item) => item.name === current.details.serviceName,
          );
          if (!service) throw new BookingError(409, "The provider no longer offers this service.");
          const configuredDuration = selectedDurationMinutes(current.details) ?? configuredServiceDuration(service);
          if (organization && configuredDuration && quote.rows[0].schedule.durationMinutes !== configuredDuration)
            throw new BookingError(409, "The proposed duration no longer matches the provider's configured service.");
          const validEntries = bookingScheduleEntries(
            { ...current.details, ...acceptedInput, serviceDurationMinutes: quote.rows[0].schedule.durationMinutes,
              timeEnds: checked.timeEnds },
            service,
            checked.timeEnd,
          );
          const storedEntries = await client.query<StoredScheduleEntry>(
            `select care_date::text as care_date, starts_at, ends_at, service_name,
               duration_minutes, rate_amount, rate_unit
             from public.petsy_booking_schedule_entries where booking_id = $1
             order by care_date for update`,
            [id],
          );
          const scheduleChanged = storedEntries.rows.length !== validEntries.length ||
            storedEntries.rows.some((entry, index) => !sameScheduleEntry(entry, validEntries[index]));
          const proposedScheduleChanged = JSON.stringify(quote.rows[0].schedule.dates) !== JSON.stringify(current.details.dates) ||
            quote.rows[0].schedule.timePreference !== current.details.timePreference ||
            JSON.stringify(quote.rows[0].schedule.timePreferences ?? {}) !== JSON.stringify(current.details.timePreferences ?? {}) ||
            quote.rows[0].schedule.checkOutTime !== current.details.checkOutTime;
          if (!organization && !proposedScheduleChanged && storedEntries.rows.length && scheduleChanged)
            throw new BookingError(409, "This request has an incomplete or changed schedule. Ask the owner to request a new schedule.");
          if (storedEntries.rows.length && scheduleChanged)
            await client.query("delete from public.petsy_booking_schedule_entries where booking_id = $1", [id]);
          if (!storedEntries.rows.length || scheduleChanged)
            await insertScheduleEntries(client, id, validEntries);
          acceptedDetails = { ...current.details, ...acceptedInput,
            serviceDurationMinutes: quote.rows[0].schedule.durationMinutes,
            scheduleConfirmed: true,
            ...(quote.rows[0].id !== "legacy" ? { acceptedQuotation: { quoteId: quote.rows[0].id, version: quote.rows[0].version,
              totalCentavos: quote.rows[0].total_centavos, lineItems: quote.rows[0].line_items } } : {}) };
          await client.query(
            `insert into public.petsy_booking_occupancy (sitter_id, care_date, booking_id)
             select $1, occupied_day.care_date, $2
             from unnest($3::date[]) as occupied_day(care_date)`,
            [current.sitter_id, id, organization ? [...new Set(validEntries.flatMap((entry) => {
              const lastDate = manilaClock(new Date(entry.ends_at)).today;
              return lastDate === entry.care_date ? [entry.care_date] : [entry.care_date, lastDate];
            }))] : checked.occupied],
          );
        }
        const updated = await client.query<BookingRow>(
          `update public.petsy_bookings set status = $2,
             details = coalesce($3::jsonb, details),
             completed_at = case when $2 = 'completed' then now() else completed_at end,
             updated_at = now(), revision = nextval('public.petsy_booking_revision_seq')
           where id = $1 returning ${columns}`,
          [id, status, acceptedDetails ? JSON.stringify(acceptedDetails) : null],
        );
        const recipientId =
          status === "accepted" || status === "declined"
            ? current.owner_id
            : current.sitter_id;
        const statusContent =
          status === "accepted"
            ? {
                subject: "Your Petsy booking is confirmed",
                heading: "Your booking is confirmed",
                message: `${current.details.sitterName} confirmed your booking for ${current.details.serviceName}. Your receipt has the confirmed schedule and pricing details.`,
                buttonLabel: "View booking receipt",
                path: `/bookings/receipt/${id}`,
              }
            : status === "declined"
              ? {
                  subject: "Your Petsy booking request was declined",
                  heading: "Your request was declined",
                  message: `${current.details.sitterName} declined your request for ${current.details.serviceName}.`,
                  buttonLabel: "View bookings",
                  path: "/bookings",
                }
              : status === "cancelled"
                ? {
                    subject: "A Petsy booking was cancelled",
                    heading: "A booking was cancelled",
                    message: `${current.details.ownerName} cancelled the booking for ${current.details.serviceName}.`,
                    buttonLabel: "View inbox",
                    path: "/sitters/inbox",
                  }
                : {
                    subject: "Petsy booking marked complete",
                    heading: "A booking was marked complete",
                    message: `The booking for ${current.details.serviceName} with ${current.details.ownerName} was marked complete.`,
                    buttonLabel: "View inbox",
                    path: "/sitters/inbox",
                  };
        await enqueueForAccount(client, notifications, recipientId, {
          eventKey: `booking:${id}:status:${status}`,
          ...statusContent,
        });
        if (status === "completed") {
          await enqueueForAccount(client, notifications, current.owner_id, {
            eventKey: `booking:${id}:review-prompt`,
            subject: "How did your Petsy booking go?",
            heading: "Share a review",
            message: `Your booking for ${current.details.serviceName} is complete. Let the sitter know how it went.`,
            buttonLabel: "Rate your sitter",
            path: `/bookings/rate/${id}`,
          });
        }
        if (status === "cancelled" && current.status === "accepted") {
          await client.query(
            "delete from public.petsy_booking_occupancy where booking_id = $1",
            [id],
          );
        }
        const schedule = await client.query<StoredScheduleEntry>(
          `select ${scheduleColumns} from public.petsy_booking_schedule_entries
           where booking_id = $1 order by care_date`,
          [id],
        );
        return { booking: updated.rows[0], schedule: schedule.rows };
      });
      await notifications.flush();
      response.json({ booking: toBooking(row.booking, userId, row.schedule) });
    } catch (error) {
      replyError(response, error);
    }
  });

  app.post("/v1/bookings/:id/rating", async (request, response) => {
    const id = request.params.id;
    const parsed = sitterRatingSchema.safeParse(request.body);
    if (
      typeof id !== "string" ||
      !z.uuid().safeParse(id).success ||
      !parsed.success
    ) {
      response.status(422).json({
        error: "Choose 1–5 stars and a comment of up to 500 characters.",
      });
      return;
    }
    const userId = response.locals.userId as string;
    const saved = await inTransaction(pool, async (client) => {
      const result = await client.query<BookingRow>(
        `update public.petsy_bookings set rating_score = $3, rating_comment = $4,
           rated_at = now(), updated_at = now(), revision = nextval('public.petsy_booking_revision_seq')
         where id = $1 and owner_id = $2 and status = 'completed' and rating_score is null
           and exists (select 1 from public.petsy_accounts account
                       where account.id = $2 and account.active_role = 'pet_owner')
         returning ${columns}`,
        [id, userId, parsed.data.score, parsed.data.comment],
      );
      if (result.rows[0]) {
        await enqueueForAccount(
          client,
          notifications,
          result.rows[0].sitter_id,
          {
            eventKey: `booking:${id}:sitter-review`,
            subject: "You received a new Petsy review",
            heading: "A pet owner reviewed your care",
            message: `${result.rows[0].details.ownerName} left a ${parsed.data.score}-star rating.`,
            buttonLabel: "Open sitter workspace",
            path: "/sitters/home",
          },
        );
      }
      return result.rows[0];
    });
    if (!saved) {
      const found = await pool.query<
        Pick<BookingRow, "owner_id" | "status" | "rating_score"> & {
          active_role: string | null;
        }
      >(
        `select booking.owner_id, booking.status, booking.rating_score, account.active_role
         from public.petsy_bookings booking join public.petsy_accounts account on account.id = booking.owner_id
         where booking.id = $1`,
        [id],
      );
      const current = found.rows[0];
      response
        .status(
          !current
            ? 404
            : current.owner_id !== userId || current.active_role !== "pet_owner"
              ? 403
              : 409,
        )
        .json({
          error: !current
            ? "Booking unavailable."
            : current.owner_id !== userId
              ? "Only the booking owner can rate this sitter."
              : current.active_role !== "pet_owner"
                ? "A Pet Owner account is required to rate this booking."
                : "This booking is not ready for a new rating.",
        });
      return;
    }
    await notifications.flush();
    const schedule = await pool.query<StoredScheduleEntry>(
      `select ${scheduleColumns} from public.petsy_booking_schedule_entries
       where booking_id = $1 order by care_date`,
      [id],
    );
    response
      .status(201)
      .json({ booking: toBooking(saved, userId, schedule.rows) });
  });
}
