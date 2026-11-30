import { z } from "zod";

import { careDateSchema, timeRangeSchema } from "../sitters/availability-schema.js";
import type { SitterInput } from "../sitters/schema.js";

const todayInManila = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });

export const bookingRequestSchema = z.object({
  sitterId: z.string().regex(/^sitter-[0-9a-f-]{36}$/).refine((value) => z.uuid().safeParse(value.slice(7)).success),
  serviceName: z.enum(["Drop-in visits", "Dog walking", "Overnight care"]),
  selectedPetIndices: z.array(z.number().int().min(0).max(19)).min(1).max(20)
    .refine((indices) => new Set(indices).size === indices.length).optional(),
  dates: z.array(careDateSchema).min(1).max(60)
    .refine((dates) => new Set(dates).size === dates.length)
    .refine((dates) => dates.every((date) => date >= todayInManila())),
  timePreference: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  careNotes: z.string().trim().max(1000),
  introPreferred: z.boolean(),
});
export const bookingStatusSchema = z.object({
  status: z.enum(["accepted", "declined", "cancelled", "completed"]),
});
export const sitterRatingSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;
export type BookingDetails = BookingRequest & {
  sitterName: string;
  ownerName: string;
  ownerAddress: string;
  ownerContact: string;
  petCount: number;
  pets: unknown[];
  petDetails: string;
  timeEnd?: string;
  timeOvernight?: boolean;
  servicePrice?: number;
  serviceUnit?: "visit" | "walk" | "night";
  serviceDurationMinutes?: number;
};
export type DateOverride = {
  date: string;
  closed: boolean | null;
  range: z.infer<typeof timeRangeSchema> | null;
  overrideType?: "closed" | "custom" | null;
  ranges?: z.infer<typeof timeRangeSchema>[] | null;
};

export function followingDate(date: string): string {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

export function occupiedDates(dates: string[], crossesMidnight: boolean): string[] {
  return [...new Set(dates.flatMap((date) => crossesMidnight ? [date, followingDate(date)] : [date]))].sort();
}

function minutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
}

export function configuredServiceDuration(service: SitterInput["listing"]["services"][number]): number | undefined {
  return service.name === "Overnight care" ? undefined : service.scheduling?.durationMinutes ?? 60;
}

function legacyRanges(slots: string[]) {
  const sorted = [...new Set(slots)].sort();
  return sorted.map((start) => {
    const endMinute = (minutes(start) + 60) % 1440;
    return {
      start,
      end: `${String(Math.floor(endMinute / 60)).padStart(2, "0")}:${String(endMinute % 60).padStart(2, "0")}`,
      overnight: minutes(start) + 60 >= 1440,
    };
  });
}

export function effectiveRanges(profile: SitterInput, date: string, override?: DateOverride) {
  const schedule = profile.schedule;
  if (override?.overrideType === "closed") return [];
  if (override?.overrideType === "custom") return override.ranges ?? [];
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const baseOpen = schedule.mode === "custom"
    ? schedule.dates.includes(date)
    : schedule.weekdays.includes(weekday);
  const open = override?.closed === null || override?.closed === undefined
    ? baseOpen : !override.closed;
  if (!open) return [];
  if (override?.range) return [override.range];
  if (schedule.mode === "weekly") {
    const windows = schedule.weeklyWindows?.[String(weekday)];
    if (windows) return windows;
  }
  const base = schedule.mode === "custom"
    ? schedule.dateRanges?.[date]
    : schedule.weeklyRanges?.[String(weekday)];
  if (base) return [base];
  return schedule.mode === "weekly"
    ? legacyRanges(schedule.weeklyTimeSlots?.[String(weekday)] ?? []) : [];
}

export function validateBookingAgainstSitter(
  request: BookingRequest,
  profile: SitterInput,
  overrides: Map<string, DateOverride>,
  petCount: number,
  savedDurationMinutes?: number,
): { timeEnd?: string; timeOvernight?: boolean; occupied: string[] } | string {
  const listing = profile.listing;
  const service = listing.services.find((item) => item.name === request.serviceName);
  if (!service)
    return "This sitter no longer offers the selected service.";
  const duration = request.serviceName === "Overnight care"
    ? 60 : savedDurationMinutes ?? configuredServiceDuration(service) ?? 60;
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440)
    return "This request has an invalid service duration.";
  if (petCount < 1 || (!listing.maxPetsPlus && petCount > listing.maxPets))
    return "The number of pets exceeds this sitter's capacity.";
  if (request.serviceName === "Overnight care" && request.dates.length > listing.longStayNights)
    return "This stay exceeds the sitter's night limit.";
  const sorted = [...request.dates].sort();
  let firstOvernight: z.infer<typeof timeRangeSchema> | undefined;
  for (const date of sorted) {
    const ranges = effectiveRanges(profile, date, overrides.get(date));
    if (!ranges.length) return "The sitter is unavailable on a selected date.";
    if (request.serviceName === "Overnight care") {
      const match = ranges.find((range) => range.overnight && range.start === request.timePreference &&
        (!firstOvernight || range.end === firstOvernight.end));
      if (!match)
        return "The requested overnight time no longer fits the sitter's schedule.";
      firstOvernight ??= match;
    } else {
      const start = minutes(request.timePreference);
      if (!ranges.some((range) => {
        const end = minutes(range.end) + (range.overnight ? 1440 : 0);
        return start >= minutes(range.start) && start + duration <= end &&
          (start - minutes(range.start)) % 30 === 0;
      }))
        return "The requested time no longer fits the sitter's schedule.";
    }
  }
  const crossesMidnight = request.serviceName === "Overnight care" || minutes(request.timePreference) + duration > 1440;
  return {
    ...(firstOvernight ? { timeEnd: firstOvernight.end, timeOvernight: true } : {}),
    occupied: occupiedDates(sorted, crossesMidnight),
  };
}
