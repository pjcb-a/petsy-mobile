import type { Express } from "express";
import type pg from "pg";
import { z } from "zod";

import { inTransaction } from "../../infrastructure/db.js";
import { enqueueForAccount, type EmailNotifications } from "../../infrastructure/emailNotifications.js";
import {
  bookingRequestSchema, bookingStatusSchema, sitterRatingSchema,
  bookableSlotsForDate, bookingScheduleEntries, configuredServiceDuration, followingDate, manilaClock, slotRequestSchema,
  validateBookingAgainstSitter, type BookingDetails, type DateOverride,
} from "./rules.js";
import type { SitterInput } from "../sitters/schema.js";

type BookingRow = {
  id: string; owner_id: string; sitter_id: string;
  revision: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "completed";
  details: BookingDetails;
  created_at: Date | string; completed_at: Date | string | null;
  rating_score: number | null; rating_comment: string | null; rated_at: Date | string | null;
};
type OwnerRow = { name: string; email: string; address: string; pets: Record<string, unknown>[] };
type SitterRow = { profile: SitterInput };
type OverrideRow = DateOverride;
const columns = "id, owner_id, sitter_id, revision, status, details, created_at, completed_at, rating_score, rating_comment, rated_at";

class BookingError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function replyError(response: import("express").Response, error: unknown) {
  if (error instanceof BookingError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (error && typeof error === "object" && "code" in error && error.code === "23505") {
    response.status(409).json({ error: "Those care dates were just booked. Refresh and choose another date." });
    return;
  }
  throw error;
}

const dateOverrides = async (client: pg.PoolClient, sitterId: string, dates: string[]) => {
  const result = await client.query<OverrideRow>(
    `select care_date::text as date, closed, time_range as range,
       override_type as "overrideType", time_ranges as ranges
     from public.petsy_sitter_availability where account_id = $1 and care_date = any($2::date[])`,
    [sitterId, dates],
  );
  return new Map(result.rows.map((row) => [row.date, row]));
};

const occupied = async (client: pg.PoolClient, sitterId: string, dates: string[], excludingId?: string) => {
  const result = await client.query<{ date: string }>(
    `select care_date::text as date from public.petsy_booking_occupancy
     where sitter_id = $1 and care_date = any($2::date[]) and ($3::uuid is null or booking_id <> $3::uuid)`,
    [sitterId, dates, excludingId ?? null],
  );
  return result.rows.length > 0;
};

function toBooking(row: BookingRow, viewerId: string) {
  const { sitterId: _sitterId, ...details } = row.details;
  return {
    ...details,
    id: row.id,
    sitterId: `sitter-${row.sitter_id}`,
    ownerAccountId: row.owner_id === viewerId ? row.owner_id : undefined,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : undefined,
    rating: row.rating_score !== null && row.rated_at ? {
      score: row.rating_score, comment: row.rating_comment ?? "",
      createdAt: new Date(row.rated_at).toISOString(),
    } : undefined,
  };
}

export function registerBookingRoutes(app: Express, pool: pg.Pool, notifications: EmailNotifications) {
  app.post("/v1/sitter-slots", async (request, response) => {
    const parsed = slotRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose a sitter, service, valid dates, and pet count." });
      return;
    }
    const { sitterId, serviceName, dates, petCount } = parsed.data;
    const accountId = sitterId.slice("sitter-".length);
    const sitter = await pool.query<SitterRow>(
      "select profile from public.petsy_sitter_profiles where account_id = $1", [accountId],
    );
    const profile = sitter.rows[0]?.profile;
    if (!profile) {
      response.status(404).json({ error: "Sitter unavailable." });
      return;
    }
    const service = profile.listing.services.find((item) => item.name === serviceName);
    if (!service) {
      response.status(422).json({ error: "This sitter does not offer the selected service." });
      return;
    }
    const allDates = [...new Set(dates.flatMap((date) => [date, followingDate(date)]))];
    const [overrides, occupancy] = await Promise.all([
      pool.query<OverrideRow>(
        `select care_date::text as date, closed, time_range as range,
           override_type as "overrideType", time_ranges as ranges
         from public.petsy_sitter_availability where account_id = $1 and care_date = any($2::date[])`,
        [accountId, dates],
      ),
      pool.query<{ date: string }>(
        `select care_date::text as date from public.petsy_booking_occupancy
         where sitter_id = $1 and care_date = any($2::date[])`,
        [accountId, allDates],
      ),
    ]);
    const byDate = new Map(overrides.rows.map((row) => [row.date, row]));
    const occupiedDates = new Set(occupancy.rows.map((row) => row.date));
    const clock = manilaClock();
    response.json({ today: clock.today, service: {
      price: service.price, unit: service.unit,
      durationMinutes: configuredServiceDuration(service),
    }, availability: dates.map((date) => ({
      date, slots: bookableSlotsForDate(profile, serviceName, date, byDate.get(date),
        petCount, occupiedDates, clock),
    })) });
  });

  app.get("/v1/bookings/revision", async (_request, response) => {
    const userId = response.locals.userId as string;
    // Sequence values are assigned before commit; a later commit can have a lower value.
    const result = await pool.query<{ revision: string; count: string }>(
      `select coalesce(sum(revision), 0)::text as revision, count(*)::text as count
       from public.petsy_bookings where owner_id = $1 or sitter_id = $1`,
      [userId],
    );
    response.json({ revision: result.rows[0]?.revision ?? "0", count: Number(result.rows[0]?.count ?? 0) });
  });

  app.get("/v1/bookings", async (_request, response) => {
    const userId = response.locals.userId as string;
    const result = await pool.query<BookingRow>(
      `select ${columns} from public.petsy_bookings
       where owner_id = $1 or sitter_id = $1 order by created_at desc, id desc`,
      [userId],
    );
    const revision = result.rows.reduce((total, row) => total + BigInt(row.revision), 0n).toString();
    response.json({ bookings: result.rows.map((row) => toBooking(row, userId)), revision, count: result.rows.length });
  });

  app.get("/v1/sitter-occupancy", async (_request, response) => {
    const result = await pool.query<{ sitter_id: string; date: string }>(
      `select sitter_id, care_date::text as date from public.petsy_booking_occupancy
       where care_date >= (now() at time zone 'Asia/Manila')::date
       order by sitter_id, care_date`,
    );
    response.json({ occupancy: result.rows.map((row) => ({ sitterId: `sitter-${row.sitter_id}`, date: row.date })) });
  });

  app.get("/v1/sitter-ratings", async (_request, response) => {
    const result = await pool.query<{ sitter_id: string; average: string; count: string }>(
      `select sitter_id, avg(rating_score)::text as average, count(*)::text as count
       from public.petsy_bookings where rating_score is not null group by sitter_id`,
    );
    response.json({ ratings: result.rows.map((row) => ({
      sitterId: `sitter-${row.sitter_id}`, average: Number(row.average), count: Number(row.count),
    })) });
  });

  app.post("/v1/bookings", async (request, response) => {
    const parsed = bookingRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(422).json({ error: "Choose valid care dates, a service, and a time." });
      return;
    }
    const userId = response.locals.userId as string;
    const input = parsed.data;
    const sitterId = input.sitterId.slice("sitter-".length);
    try {
      const row = await inTransaction(pool, async (client) => {
        const owner = await client.query<OwnerRow>(
          `select profile.name, profile.email, profile.address,
             coalesce((select jsonb_agg(pet.profile order by pet.position)
               from public.petsy_pets pet where pet.owner_id = profile.account_id), '[]'::jsonb) as pets
           from public.petsy_owner_profiles profile
           join public.petsy_accounts account on account.id = profile.account_id
           where profile.account_id = $1 and account.active_role = 'owner'
           for update of profile`,
          [userId],
        );
        if (!owner.rows[0]) throw new BookingError(403, "Complete your owner profile before requesting care.");
        if (sitterId === userId) throw new BookingError(403, "You cannot book your own sitter listing.");
        const sitter = await client.query<SitterRow>(
          "select profile from public.petsy_sitter_profiles where account_id = $1 for update",
          [sitterId],
        );
        if (!sitter.rows[0]) throw new BookingError(404, "Sitter unavailable.");
        const profile = sitter.rows[0].profile;
        const dates = [...input.dates].sort();
        const overrides = await dateOverrides(client, sitterId, dates);
        const ownerPets = owner.rows[0].pets;
        const selectedPetIndices = input.selectedPetIndices ?? ownerPets.map((_, index) => index);
        if (selectedPetIndices.some((index) => index >= ownerPets.length))
          throw new BookingError(422, "Choose pets from your saved profile.");
        const pets = selectedPetIndices.map((index) => {
          const { imageUri: _imageUri, photoPath: _photoPath, ...pet } = ownerPets[index];
          return pet;
        });
        const checked = validateBookingAgainstSitter({ ...input, dates }, profile, overrides, pets.length);
        if (typeof checked === "string") throw new BookingError(409, checked);
        const service = profile.listing.services.find((item) => item.name === input.serviceName)!;
        if (await occupied(client, sitterId, checked.occupied))
          throw new BookingError(409, "Those care dates are already booked.");
        const duplicate = await client.query<{ id: string }>(
          `select id from public.petsy_bookings
           where owner_id = $1 and sitter_id = $2 and status in ('pending', 'accepted')
             and details->>'serviceName' = $3 and details->>'timePreference' = $4
             and details->'dates' = $5::jsonb
             and coalesce(details->'selectedPetIndices', '[]'::jsonb) = $6::jsonb
           limit 1`,
          [userId, sitterId, input.serviceName, input.timePreference,
            JSON.stringify(dates), JSON.stringify(input.selectedPetIndices ?? [])],
        );
        if (duplicate.rows.length)
          throw new BookingError(409, "You already sent this request. Check your bookings before trying again.");
        const details: BookingDetails = {
          ...input, dates,
          sitterName: profile.name,
          ownerName: owner.rows[0].name,
          ownerAddress: owner.rows[0].address,
          ownerContact: owner.rows[0].email,
          petCount: pets.length,
          pets,
          petDetails: pets.map((pet) => String(pet.name ?? "")).join(" · "),
          servicePrice: service.price,
          serviceUnit: service.unit,
          serviceDurationMinutes: configuredServiceDuration(service),
          timeEnd: checked.timeEnd,
          timeOvernight: checked.timeOvernight,
        };
        const saved = await client.query<BookingRow>(
          `insert into public.petsy_bookings (owner_id, sitter_id, status, details)
           values ($1, $2, 'pending', $3::jsonb) returning ${columns}`,
          [userId, sitterId, JSON.stringify(details)],
        );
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
        return saved.rows[0];
      });
      await notifications.flush();
      response.status(201).json({ booking: toBooking(row, userId) });
    } catch (error) { replyError(response, error); }
  });

  app.put("/v1/bookings/:id/status", async (request, response) => {
    const id = request.params.id;
    const parsed = bookingStatusSchema.safeParse(request.body);
    if (typeof id !== "string" || !z.uuid().safeParse(id).success || !parsed.success) {
      response.status(422).json({ error: "Choose a valid booking and status." });
      return;
    }
    const userId = response.locals.userId as string;
    const status = parsed.data.status;
    try {
      const row = await inTransaction(pool, async (client) => {
        const found = await client.query<BookingRow>(
          `select ${columns} from public.petsy_bookings where id = $1 for update`, [id],
        );
        const current = found.rows[0];
        if (!current) throw new BookingError(404, "Booking unavailable.");
        const sitterAction = status === "accepted" || status === "declined";
        if (sitterAction ? current.sitter_id !== userId : current.owner_id !== userId)
          throw new BookingError(403, "This booking belongs to another account.");
        const actor = await client.query<{ active_role: string | null }>(
          "select active_role from public.petsy_accounts where id = $1", [userId],
        );
        if (actor.rows[0]?.active_role !== (sitterAction ? "sitter" : "owner"))
          throw new BookingError(403, "Choose the matching role before changing this booking.");
        if (sitterAction ? current.status !== "pending"
          : status === "completed" ? current.status !== "accepted"
            : current.status !== "pending" && current.status !== "accepted")
          throw new BookingError(409, "This booking can no longer change to that status.");
        if (status === "accepted") {
          const sitter = await client.query<SitterRow>(
            "select profile from public.petsy_sitter_profiles where account_id = $1 for update",
            [current.sitter_id],
          );
          if (!sitter.rows[0]) throw new BookingError(404, "Sitter unavailable.");
          const input = bookingRequestSchema.safeParse(current.details);
          if (!input.success) throw new BookingError(409, "This request is no longer valid.");
          const overrides = await dateOverrides(client, current.sitter_id, input.data.dates);
          const checked = validateBookingAgainstSitter(
            input.data, sitter.rows[0].profile, overrides, current.details.petCount,
            current.details.serviceDurationMinutes ?? 60,
          );
          if (typeof checked === "string") throw new BookingError(409, checked);
          if (await occupied(client, current.sitter_id, checked.occupied, id))
            throw new BookingError(409, "Those care dates are already booked.");
          await client.query(
            `insert into public.petsy_booking_occupancy (sitter_id, care_date, booking_id)
             select $1, occupied_day.care_date, $2
             from unnest($3::date[]) as occupied_day(care_date)`,
            [current.sitter_id, id, checked.occupied],
          );
          const service = sitter.rows[0].profile.listing.services.find(
            (item) => item.name === current.details.serviceName,
          )!;
          await client.query(
            `insert into public.petsy_booking_schedule_entries
               (booking_id, care_date, starts_at, ends_at, service_name, duration_minutes, rate_amount, rate_unit)
             select $1::uuid, entry.care_date::date, entry.starts_at::timestamptz,
               entry.ends_at::timestamptz, entry.service_name, entry.duration_minutes,
               entry.rate_amount, entry.rate_unit
             from jsonb_to_recordset($2::jsonb) as entry(
               care_date text, starts_at text, ends_at text, service_name text,
               duration_minutes integer, rate_amount integer, rate_unit text)`,
            [id, JSON.stringify(bookingScheduleEntries(current.details, service, checked.timeEnd))],
          );
        }
        const updated = await client.query<BookingRow>(
          `update public.petsy_bookings set status = $2,
             completed_at = case when $2 = 'completed' then now() else completed_at end,
             updated_at = now(), revision = nextval('public.petsy_booking_revision_seq')
           where id = $1 returning ${columns}`,
          [id, status],
        );
        const recipientId = status === "accepted" || status === "declined" ? current.owner_id : current.sitter_id;
        const statusContent = status === "accepted"
          ? {
            subject: "Your Petsy booking request was accepted",
            heading: "Your request was accepted",
            message: `${current.details.sitterName} accepted your request for ${current.details.serviceName}.`,
            buttonLabel: "View booking",
            path: `/bookings/status/${id}`,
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
          await client.query("delete from public.petsy_booking_occupancy where booking_id = $1", [id]);
          await client.query("delete from public.petsy_booking_schedule_entries where booking_id = $1", [id]);
        }
        return updated.rows[0];
      });
      await notifications.flush();
      response.json({ booking: toBooking(row, userId) });
    } catch (error) { replyError(response, error); }
  });

  app.post("/v1/bookings/:id/rating", async (request, response) => {
    const id = request.params.id;
    const parsed = sitterRatingSchema.safeParse(request.body);
    if (typeof id !== "string" || !z.uuid().safeParse(id).success || !parsed.success) {
      response.status(422).json({ error: "Choose 1–5 stars and a comment of up to 500 characters." });
      return;
    }
    const userId = response.locals.userId as string;
    const saved = await inTransaction(pool, async (client) => {
      const result = await client.query<BookingRow>(
        `update public.petsy_bookings set rating_score = $3, rating_comment = $4,
           rated_at = now(), updated_at = now(), revision = nextval('public.petsy_booking_revision_seq')
         where id = $1 and owner_id = $2 and status = 'completed' and rating_score is null
           and exists (select 1 from public.petsy_accounts account
                       where account.id = $2 and account.active_role = 'owner')
         returning ${columns}`,
        [id, userId, parsed.data.score, parsed.data.comment],
      );
      if (result.rows[0]) {
        await enqueueForAccount(client, notifications, result.rows[0].sitter_id, {
          eventKey: `booking:${id}:sitter-review`,
          subject: "You received a new Petsy review",
          heading: "A pet owner reviewed your care",
          message: `${result.rows[0].details.ownerName} left a ${parsed.data.score}-star rating.`,
          buttonLabel: "Open sitter workspace",
          path: "/sitters/home",
        });
      }
      return result.rows[0];
    });
    if (!saved) {
      const found = await pool.query<Pick<BookingRow, "owner_id" | "status" | "rating_score"> & { active_role: string | null }>(
        `select booking.owner_id, booking.status, booking.rating_score, account.active_role
         from public.petsy_bookings booking join public.petsy_accounts account on account.id = booking.owner_id
         where booking.id = $1`, [id],
      );
      const current = found.rows[0];
      response.status(!current ? 404 : current.owner_id !== userId || current.active_role !== "owner" ? 403 : 409).json({
        error: !current ? "Booking unavailable." : current.owner_id !== userId
          ? "Only the booking owner can rate this sitter."
          : current.active_role !== "owner" ? "Choose the owner role before rating."
          : "This booking is not ready for a new rating.",
      });
      return;
    }
    await notifications.flush();
    response.status(201).json({ booking: toBooking(saved, userId) });
  });
}
