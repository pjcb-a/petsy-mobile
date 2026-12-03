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
  timePreferences: z.record(careDateSchema, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).optional(),
  careNotes: z.string().trim().max(1000),
  introPreferred: z.boolean(),
}).superRefine((request, context) => {
  if (request.timePreferences && (Object.keys(request.timePreferences).length !== request.dates.length ||
    request.dates.some((date) => !request.timePreferences?.[date])))
    context.addIssue({ code: "custom", path: ["timePreferences"], message: "Choose a time for every care date." });
});
export const slotRequestSchema = z.object({
  sitterId: z.string().regex(/^sitter-[0-9a-f-]{36}$/).refine((value) => z.uuid().safeParse(value.slice(7)).success),
  serviceName: z.enum(["Drop-in visits", "Dog walking", "Overnight care"]),
  dates: z.array(careDateSchema).min(1).max(120)
    .refine((dates) => new Set(dates).size === dates.length),
  petCount: z.number().int().min(1).max(20),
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
  timeEnds?: Record<string, string>;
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

export type BookableSlot = { start: string; end: string; overnight: boolean };
export type ReservedAppointment = { startsAt: string; endsAt: string; serviceName: string; petCount: number };
export function manilaClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const value = (part: string) => parts.find((item) => item.type === part)?.value ?? "00";
  return { today: `${value("year")}-${value("month")}-${value("day")}`,
    minute: Number(value("hour")) * 60 + Number(value("minute")), nowMs: now.getTime() };
}

export function bookableSlotsForDate(
  profile: SitterInput,
  serviceName: BookingRequest["serviceName"],
  date: string,
  override: DateOverride | undefined,
  petCount: number,
  occupied: Set<string>,
  clock: { today: string; minute: number; nowMs?: number } = manilaClock(),
  savedDurationMinutes?: number,
): BookableSlot[] {
  const service = profile.listing.services.find((item) => item.name === serviceName);
  if (!service || petCount < 1 || (!profile.listing.maxPetsPlus && petCount > profile.listing.maxPets) ||
    date < clock.today || occupied.has(date)) return [];
  const duration = savedDurationMinutes ?? configuredServiceDuration(service) ?? 60;
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return [];
  const slots: BookableSlot[] = [];
  for (const range of effectiveRanges(profile, date, override)) {
    if (serviceName === "Overnight care") {
      if (!range.overnight || occupied.has(followingDate(date))) continue;
      slots.push({ start: range.start, end: range.end, overnight: true });
      continue;
    }
    const end = minutes(range.end) + (range.overnight ? 1440 : 0);
    for (let start = minutes(range.start); start + duration <= end && start < 1440; start += 30) {
      if (start + duration > 1440 && occupied.has(followingDate(date))) continue;
      slots.push({
        start: `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`,
        end: `${String(Math.floor(((start + duration) % 1440) / 60)).padStart(2, "0")}:${String((start + duration) % 60).padStart(2, "0")}`,
        overnight: start + duration >= 1440,
      });
    }
  }
  return [...new Map(slots.map((slot) => [`${slot.start}|${slot.end}`, slot])).values()]
    .filter((slot) => date !== clock.today || minutes(slot.start) > clock.minute)
    .filter((slot) => new Date(`${date}T${slot.start}:00+08:00`).getTime() >=
      (clock.nowMs ?? new Date(`${clock.today}T00:00:00+08:00`).getTime() + clock.minute * 60_000) +
      (service.scheduling?.minNoticeMinutes ?? 0) * 60_000)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function slotFitsReservations(profile: SitterInput, serviceName: BookingRequest["serviceName"],
  date: string, slot: BookableSlot, petCount: number, reservations: ReservedAppointment[]): boolean {
  const service = profile.listing.services.find((item) => item.name === serviceName);
  if (!service) return false;
  const start = new Date(`${date}T${slot.start}:00+08:00`).getTime();
  const end = new Date(`${slot.overnight ? followingDate(date) : date}T${slot.end}:00+08:00`).getTime();
  const buffer = service.scheduling?.bufferMinutes ?? 0;
  const overlapping = reservations.filter((reserved) => {
    const other = profile.listing.services.find((item) => item.name === reserved.serviceName);
    const separation = Math.max(buffer, other?.scheduling?.bufferMinutes ?? 0) * 60_000;
    return start < new Date(reserved.endsAt).getTime() + separation &&
      new Date(reserved.startsAt).getTime() < end + separation;
  });
  if (!overlapping.length) return true;
  // These are individual sitter services; separate simultaneous appointments are exclusive.
  const exclusive = ["Drop-in visits", "Dog walking", "Overnight care"];
  if (exclusive.includes(serviceName) || overlapping.some((item) => exclusive.includes(item.serviceName)))
    return false;
  const limit = service.scheduling?.maxConcurrentAppointments ?? 1;
  return overlapping.length < limit && (profile.listing.maxPetsPlus ||
    petCount + overlapping.reduce((total, item) => total + item.petCount, 0) <= profile.listing.maxPets);
}

export function bookingScheduleEntries(
  details: BookingDetails,
  service: SitterInput["listing"]["services"][number],
  overnightEnd?: string,
) {
  return details.dates.map((date) => {
    const start = details.timePreferences?.[date] ?? details.timePreference;
    const duration = details.serviceName === "Overnight care"
      ? minutes(details.timeEnds?.[date] ?? overnightEnd ?? details.timeEnd ?? "00:00") + 1440 - minutes(start)
      : details.serviceDurationMinutes ?? 60;
    const startsAt = new Date(`${date}T${start}:00+08:00`);
    return {
      care_date: date,
      starts_at: startsAt.toISOString(),
      ends_at: new Date(startsAt.getTime() + duration * 60_000).toISOString(),
      service_name: details.serviceName,
      duration_minutes: duration,
      rate_amount: details.servicePrice ?? service.price,
      rate_unit: details.serviceUnit ?? service.unit,
    };
  });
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
  reservations: ReservedAppointment[] = [],
  legacyOccupied = new Set<string>(),
): { timeEnd?: string; timeEnds?: Record<string, string>; timeOvernight?: boolean; occupied: string[] } | string {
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
  let firstOvernight: BookableSlot | undefined;
  const timeEnds: Record<string, string> = {};
  const occupied = new Set<string>();
  const clock = manilaClock();
  for (const date of sorted) {
    const ranges = effectiveRanges(profile, date, overrides.get(date));
    if (!ranges.length) return "The sitter is unavailable on a selected date.";
    const match = bookableSlotsForDate(profile, request.serviceName, date, overrides.get(date),
      petCount, legacyOccupied, clock, duration).find((slot) => slot.start ===
        (request.timePreferences?.[date] ?? request.timePreference) &&
        (request.timePreferences || request.serviceName !== "Overnight care" || !firstOvernight || slot.end === firstOvernight.end));
    if (!match) return request.serviceName === "Overnight care"
      ? "The requested overnight time no longer fits the sitter's schedule."
      : "The requested time no longer fits the sitter's schedule.";
    if (!slotFitsReservations(profile, request.serviceName, date, match, petCount, reservations))
      return "The requested time conflicts with an accepted reservation or appointment buffer.";
    if (request.serviceName === "Overnight care") firstOvernight ??= match;
    if (request.serviceName === "Overnight care") timeEnds[date] = match.end;
    occupied.add(date);
    if (request.serviceName === "Overnight care" ||
      minutes(request.timePreferences?.[date] ?? request.timePreference) + duration > 1440)
      occupied.add(followingDate(date));
  }
  return {
    ...(firstOvernight ? { timeEnd: firstOvernight.end, timeOvernight: true } : {}),
    ...(request.timePreferences && request.serviceName === "Overnight care" ? { timeEnds } : {}),
    occupied: [...occupied].sort(),
  };
}
