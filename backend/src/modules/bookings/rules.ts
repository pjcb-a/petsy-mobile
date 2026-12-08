import { z } from "zod";

import { careDateSchema, timeRangeSchema } from "../sitters/availability-schema.js";
import type { SitterInput } from "../sitters/schema.js";

const todayInManila = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });

export const bookingRequestSchema = z.object({
  sitterId: z.string().regex(/^sitter-[0-9a-f-]{36}$/).refine((value) => z.uuid().safeParse(value.slice(7)).success),
  serviceName: z.enum(["Drop-in visits", "Dog walking", "Overnight care", "Dog Walking & Outings",
    "Vet Runs & Grooming Companion", "Overnight-Pet Sitting", "Stay-in Pet Sitting", "Wedding Pet Handler"]),
  catalogServiceId: z.uuid().optional(),
  estimateId: z.uuid().optional(),
  serviceDurationMinutes: z.number().int().min(1).max(1440).optional(),
  requestedAddOns: z.array(z.object({
    name: z.enum(["Medication care", "Pet taxi (within Daet)", "Overtime (per hour)" ]),
    price: z.number().int().min(1).max(100000),
  })).max(3).optional(),
  selectedPetIndices: z.array(z.number().int().min(0).max(19)).min(1).max(20)
    .refine((indices) => new Set(indices).size === indices.length).optional(),
  dates: z.array(careDateSchema).min(1).max(60)
    .refine((dates) => new Set(dates).size === dates.length)
    .refine((dates) => dates.every((date) => date >= todayInManila())),
  timePreference: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timePreferences: z.record(careDateSchema, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).optional(),
  schedulingFlexibility: z.enum(["specific", "flexible"]).optional(),
  schedulingInstructions: z.string().trim().max(1000).optional(),
  overnightStay: z.boolean().optional(),
  checkOutTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  careNotes: z.string().trim().max(1000),
  introPreferred: z.boolean(),
}).superRefine((request, context) => {
  if (request.timePreferences && (Object.keys(request.timePreferences).length !== request.dates.length ||
    request.dates.some((date) => !request.timePreferences?.[date])))
    context.addIssue({ code: "custom", path: ["timePreferences"], message: "Choose a time for every care date." });
  if (!request.overnightStay && request.timePreferences &&
      Object.keys(request.timePreferences).some((date) => !request.dates.includes(date)))
    context.addIssue({ code: "custom", path: ["timePreferences"], message: "Times may only be selected for requested dates." });
  if (request.estimateId && !request.catalogServiceId)
    context.addIssue({ code: "custom", path: ["estimateId"], message: "An estimate needs a catalog service." });
  if (request.requestedAddOns && new Set(request.requestedAddOns.map((addOn) => addOn.name)).size !== request.requestedAddOns.length)
    context.addIssue({ code: "custom", path: ["requestedAddOns"], message: "Choose each extra only once." });
  if (request.overnightStay && (request.serviceName !== "Overnight care" || !request.checkOutTime ||
    request.timePreferences || [...request.dates].sort().some((date, index, dates) =>
      index > 0 && followingDate(dates[index - 1]) !== date)))
    context.addIssue({ code: "custom", path: ["dates"], message: "Choose consecutive nights and check-out time." });
});
export const slotRequestSchema = z.object({
  sitterId: z.string().regex(/^sitter-[0-9a-f-]{36}$/).refine((value) => z.uuid().safeParse(value.slice(7)).success),
  serviceName: z.enum(["Drop-in visits", "Dog walking", "Overnight care", "Dog Walking & Outings",
    "Vet Runs & Grooming Companion", "Overnight-Pet Sitting", "Stay-in Pet Sitting", "Wedding Pet Handler"]),
  dates: z.array(careDateSchema).min(1).max(120)
    .refine((dates) => new Set(dates).size === dates.length),
  petCount: z.number().int().min(1).max(20),
  overnightStay: z.boolean().optional(),
}).superRefine((request, context) => {
  if (request.overnightStay && (request.serviceName !== "Overnight care" ||
    [...request.dates].sort().some((date, index, dates) =>
      index > 0 && followingDate(dates[index - 1]) !== date)))
    context.addIssue({ code: "custom", path: ["dates"], message: "Choose consecutive overnight dates." });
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
  providerClassification?: "independent" | "organization";
  quotationRequired?: boolean;
  requestedSchedule?: { dates: string[]; timePreference: string; timePreferences?: Record<string, string>;
    checkOutTime?: string; durationMinutes?: number; schedulingFlexibility?: "specific" | "flexible" };
  scheduleConfirmed?: boolean;
  scheduleFlexibility?: "specific" | "flexible";
  scheduleInstructions?: string;
  acceptedQuotation?: { quoteId: string; version: number; totalCentavos: number; lineItems: unknown };
  pricingSnapshot?: unknown;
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
  serviceUnit?: "pet" | "visit" | "walk" | "night";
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
export type OvernightStayOption = { checkIn: string; checkOut: string };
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
  if (serviceName === "Overnight care")
    return [...new Map(overnightStayOptions(profile, [date],
      new Map(override ? [[date, override]] : []), petCount, [], occupied, clock, 1)
      .map((option) => [option.checkIn, option])).values()].map((option) => ({
        start: option.checkIn, end: option.checkOut, overnight: true }));
  const duration = savedDurationMinutes ?? configuredServiceDuration(service) ?? 60;
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return [];
  const slots: BookableSlot[] = [];
  for (const range of effectiveRanges(profile, date, override)) {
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
  const start = new Date(`${date}T${slot.start}:00+08:00`).getTime();
  const end = new Date(`${slot.overnight ? followingDate(date) : date}T${slot.end}:00+08:00`).getTime();
  return intervalFitsReservations(profile, serviceName, start, end, petCount, reservations);
}

function intervalFitsReservations(profile: SitterInput, serviceName: BookingRequest["serviceName"],
  start: number, end: number, petCount: number, reservations: ReservedAppointment[]): boolean {
  const service = profile.listing.services.find((item) => item.name === serviceName);
  if (!service) return false;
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

function windowTimes(window: { start: string; end: string }): string[] {
  const first = minutes(window.start);
  const last = minutes(window.end);
  const result: string[] = [];
  for (let minute = first; minute <= last; minute += 30)
    result.push(`${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
  if (result.at(-1) !== window.end) result.push(window.end);
  return result;
}

export function overnightStayOptions(profile: SitterInput, dates: string[],
  overrides: Map<string, DateOverride>, petCount: number, reservations: ReservedAppointment[] = [],
  legacyOccupied = new Set<string>(),
  clock: { today: string; minute: number; nowMs?: number } = manilaClock(),
  maxOptions = Number.POSITIVE_INFINITY,
): OvernightStayOption[] {
  const service = profile.listing.services.find((item) => item.name === "Overnight care");
  const nights = [...dates].sort();
  if (!service || !nights.length || nights.length > profile.listing.longStayNights ||
    petCount < 1 || (!profile.listing.maxPetsPlus && petCount > profile.listing.maxPets) ||
    nights[0] < clock.today || nights.some((date, index) =>
      (index > 0 && followingDate(nights[index - 1]) !== date) || legacyOccupied.has(date)) ||
    legacyOccupied.has(followingDate(nights[nights.length - 1]))) return [];
  const config = service.scheduling?.overnightAvailability;
  let options: OvernightStayOption[] = [];
  for (const [index, date] of nights.entries()) {
    const override = overrides.get(date);
    if (override?.overrideType === "closed" || override?.closed === true) return [];
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (config) {
      if (!config.weekdays.includes(weekday)) return [];
      if (index === 0) options = windowTimes(config.checkIn).flatMap((checkIn) =>
        windowTimes(config.checkOut).map((checkOut) => ({ checkIn, checkOut })));
      continue;
    }
    const dayOptions = effectiveRanges(profile, date, override).filter((range) => range.overnight)
      .map((range) => ({ checkIn: range.start, checkOut: range.end }));
    if (!dayOptions.length) return [];
    options = index === 0 ? dayOptions : options.filter((option) => dayOptions.some((candidate) =>
      candidate.checkIn === option.checkIn && candidate.checkOut === option.checkOut));
    if (!options.length) return [];
  }
  const checkoutDate = followingDate(nights[nights.length - 1]);
  const checkoutOverride = overrides.get(checkoutDate);
  if (checkoutOverride?.overrideType === "closed" || checkoutOverride?.closed === true) return [];
  const notice = (service.scheduling?.minNoticeMinutes ?? 0) * 60_000;
  const nowMs = clock.nowMs ?? new Date(`${clock.today}T00:00:00+08:00`).getTime() + clock.minute * 60_000;
  const available: OvernightStayOption[] = [];
  for (const option of options) {
    const start = new Date(`${nights[0]}T${option.checkIn}:00+08:00`).getTime();
    const end = new Date(`${checkoutDate}T${option.checkOut}:00+08:00`).getTime();
    if (start >= nowMs + notice && end > start &&
      intervalFitsReservations(profile, "Overnight care", start, end, petCount, reservations))
      available.push(option);
    if (available.length >= maxOptions) break;
  }
  return available;
}

export function bookingScheduleEntries(
  details: BookingDetails,
  service: SitterInput["listing"]["services"][number],
  overnightEnd?: string,
) {
  return details.dates.map((date) => {
    const start = details.timePreferences?.[date] ?? details.timePreference;
    const duration = details.overnightStay
      ? (new Date(`${followingDate(date)}T${date === details.dates.at(-1)
        ? details.checkOutTime : start}:00+08:00`).getTime() -
        new Date(`${date}T${start}:00+08:00`).getTime()) / 60_000
      : details.serviceName === "Overnight care"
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
  if (request.overnightStay) {
    const options = overnightStayOptions(profile, request.dates, overrides, petCount,
      reservations, legacyOccupied);
    if (!options.some((option) => option.checkIn === request.timePreference &&
      option.checkOut === request.checkOutTime))
      return "The requested overnight stay no longer fits check-in, check-out, or sitter availability.";
    return { timeEnd: request.checkOutTime, timeOvernight: true,
      occupied: [...new Set(request.dates.flatMap((date) => [date, followingDate(date)]))].sort() };
  }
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
