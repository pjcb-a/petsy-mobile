import assert from "node:assert/strict";
import test from "node:test";

import { bookableSlotsForDate, bookingRequestSchema, bookingScheduleEntries, effectiveRanges,
  followingDate, manilaClock, occupiedDates, overnightStayOptions, slotFitsReservations,
  slotRequestSchema, validateBookingAgainstSitter } from "./rules.js";
import { validSitter } from "../../testing/sitter-fixture.js";
import type { SitterInput } from "../sitters/schema.js";

function nextWeekday(day: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + ((day - date.getUTCDay() + 7) % 7) + 7);
  return date.toISOString().slice(0, 10);
}

test("booking rules validate schedule, time, capacity, overrides and spillover", () => {
  const monday = nextWeekday(1);
  const tuesday = followingDate(monday);
  const input = {
    sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking" as const,
    dates: [monday], timePreference: "08:00", careNotes: "", introPreferred: false,
  };
  assert.equal(bookingRequestSchema.safeParse(input).success, true);
  assert.equal(bookingRequestSchema.safeParse({ ...input, dates: [monday, monday] }).success, false);
  assert.equal(bookingRequestSchema.safeParse({ ...input, dates: ["2020-01-01"] }).success, false);
  assert.equal(bookingRequestSchema.safeParse({ ...input, timePreference: "25:00" }).success, false);
  const profile = validSitter as SitterInput;
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1), { occupied: [monday] });
  assert.match(String(validateBookingAgainstSitter(input, profile, new Map(), 3)), /capacity/);
  assert.match(String(validateBookingAgainstSitter({ ...input, timePreference: "17:00" }, profile, new Map(), 1)), /time/);
  assert.match(String(validateBookingAgainstSitter({ ...input, dates: [tuesday] }, profile, new Map(), 1)), /unavailable/);
  const openTuesday = new Map([[tuesday, { date: tuesday, closed: false, range: { start: "08:00", end: "17:00", overnight: false } }]]);
  assert.deepEqual(validateBookingAgainstSitter({ ...input, dates: [tuesday] }, profile, openTuesday, 1), { occupied: [tuesday] });
  const closedMonday = new Map([[monday, { date: monday, closed: true, range: null }]]);
  assert.deepEqual(effectiveRanges(profile, monday, closedMonday.get(monday)), []);
  assert.deepEqual(occupiedDates(["2026-12-31"], true), ["2026-12-31", "2027-01-01"]);
});

test("overnight stays use separate windows and reserve the full consecutive stay", () => {
  const first = nextWeekday(1);
  const second = followingDate(first);
  const checkout = followingDate(second);
  const profile: SitterInput = { ...validSitter,
    schedule: { mode: "custom", dates: [first], weekdays: [],
      dateRanges: { [first]: { start: "09:00", end: "17:00", overnight: false } } },
    listing: { ...validSitter.listing, longStayNights: 2, services: [{
      name: "Overnight care", description: "Stay with pets overnight", price: 1200,
      unit: "night", scheduling: { overnightAvailability: {
        weekdays: [1, 2], checkIn: { start: "18:00", end: "19:00" },
        checkOut: { start: "08:00", end: "09:00" },
      } },
    }] },
  } as SitterInput;
  const request = { sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Overnight care" as const, dates: [first, second],
    timePreference: "18:00", overnightStay: true, checkOutTime: "09:00",
    careNotes: "", introPreferred: false };
  assert.equal(bookingRequestSchema.safeParse(request).success, true);
  assert.equal(bookingRequestSchema.safeParse({ ...request, dates: [first, checkout] }).success, false);
  assert.equal(slotRequestSchema.safeParse({ sitterId: request.sitterId,
    serviceName: request.serviceName, dates: [first, checkout], petCount: 1,
    overnightStay: true }).success, false);
  const options = overnightStayOptions(profile, request.dates, new Map(), 1);
  assert.ok(options.some((option) => option.checkIn === "18:00" && option.checkOut === "09:00"));
  assert.deepEqual(validateBookingAgainstSitter(request, profile, new Map(), 1), {
    timeEnd: "09:00", timeOvernight: true, occupied: [first, second, checkout],
  });
  const entries = bookingScheduleEntries({ ...request, sitterName: "Sitter", ownerName: "Owner",
    ownerAddress: "Naga City", ownerContact: "owner@example.com", petCount: 1,
    pets: [], petDetails: "", servicePrice: 1200, serviceUnit: "night" },
  profile.listing.services[0]);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].ends_at, entries[1].starts_at);
  assert.equal(entries[1].ends_at, new Date(`${checkout}T09:00:00+08:00`).toISOString());
  assert.deepEqual(entries.map((entry) => entry.rate_amount), [1200, 1200]);
  assert.match(String(validateBookingAgainstSitter(request, profile, new Map(), 1,
    undefined, [{ startsAt: new Date(`${second}T11:00:00+08:00`).toISOString(),
      endsAt: new Date(`${second}T12:00:00+08:00`).toISOString(),
      serviceName: "Dog walking", petCount: 1 }])), /overnight stay/);
  assert.match(String(validateBookingAgainstSitter({ ...request, checkOutTime: "10:00" },
    profile, new Map(), 1)), /overnight stay/);
  assert.match(String(validateBookingAgainstSitter({ ...request, dates: [first, second, checkout] },
    profile, new Map(), 1)), /night limit/);
});

test("accepted intervals, travel buffers and notice limit available appointment times", () => {
  const date = nextWeekday(1);
  const profile: SitterInput = { ...validSitter,
    listing: { ...validSitter.listing, services: [{ ...validSitter.listing.services[0],
      scheduling: { durationMinutes: 60, maxConcurrentAppointments: 3, bufferMinutes: 30,
        minNoticeMinutes: 120 } }] },
    schedule: { mode: "custom", dates: [date], weekdays: [],
      dateRanges: { [date]: { start: "09:00", end: "16:00", overnight: false } } },
  } as SitterInput;
  const accepted = [{ startsAt: new Date(`${date}T09:00:00+08:00`).toISOString(),
    endsAt: new Date(`${date}T10:00:00+08:00`).toISOString(),
    serviceName: "Dog walking", petCount: 1 }];
  const slot = (start: string, end: string) => ({ start, end, overnight: false });
  assert.equal(slotFitsReservations(profile, "Dog walking", date, slot("09:00", "10:00"), 1, accepted), false);
  assert.equal(slotFitsReservations(profile, "Dog walking", date, slot("10:00", "11:00"), 1, accepted), false);
  assert.equal(slotFitsReservations(profile, "Dog walking", date, slot("10:30", "11:30"), 1, accepted), true);
  const request = { sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking" as const, dates: [date], timePreference: "09:00",
    careNotes: "", introPreferred: false };
  assert.match(String(validateBookingAgainstSitter(request, profile, new Map(), 1,
    undefined, accepted)), /conflicts/);
  assert.deepEqual(validateBookingAgainstSitter({ ...request, timePreference: "10:30" },
    profile, new Map(), 1, undefined, accepted), { occupied: [date] });
  const nextDate = followingDate(date);
  profile.schedule.dates.push(nextDate);
  profile.schedule.dateRanges![nextDate] = { start: "09:00", end: "16:00", overnight: false };
  const secondDayReservation = { ...accepted[0],
    startsAt: new Date(`${nextDate}T09:00:00+08:00`).toISOString(),
    endsAt: new Date(`${nextDate}T10:00:00+08:00`).toISOString() };
  assert.match(String(validateBookingAgainstSitter({ ...request, dates: [date, nextDate],
    timePreferences: { [date]: "10:30", [nextDate]: "09:00" } }, profile, new Map(), 1,
  undefined, [secondDayReservation])), /conflicts/);
  assert.equal(slotFitsReservations(profile, "Dog walking", nextDate, slot("09:00", "10:00"),
    1, [{ startsAt: new Date(`${date}T22:00:00+08:00`).toISOString(),
      endsAt: new Date(`${nextDate}T10:00:00+08:00`).toISOString(),
      serviceName: "Overnight care", petCount: 1 }]), false);
  const clock = { today: date, minute: 8 * 60, nowMs: new Date(`${date}T08:00:00+08:00`).getTime() };
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1,
    new Set(), clock).slice(0, 2).map((item) => item.start), ["10:00", "10:30"]);
});

test("current sitter services remain exclusive despite configured concurrency or pet capacity", () => {
  const date = nextWeekday(1);
  const profile: SitterInput = { ...validSitter, listing: { ...validSitter.listing,
    services: [
      { name: "Drop-in visits", description: "Care for pets together", price: 300, unit: "visit",
        scheduling: { durationMinutes: 60, maxConcurrentAppointments: 3 } },
      { name: "Dog walking", description: "One hour neighborhood walk", price: 350, unit: "walk",
        scheduling: { durationMinutes: 60, maxConcurrentAppointments: 3 } },
    ] },
  } as SitterInput;
  const slot = { start: "09:00", end: "10:00", overnight: false };
  const reserved = [{ startsAt: new Date(`${date}T09:00:00+08:00`).toISOString(),
    endsAt: new Date(`${date}T10:00:00+08:00`).toISOString(),
    serviceName: "Drop-in visits", petCount: 1 }];
  assert.equal(slotFitsReservations(profile, "Drop-in visits", date, slot, 1, reserved), false);
  assert.equal(slotFitsReservations(profile, "Drop-in visits", date, slot, 2, reserved), false);
  assert.equal(slotFitsReservations(profile, "Drop-in visits", date, slot, 1, [...reserved, reserved[0]]), false);
  assert.equal(slotFitsReservations(profile, "Dog walking", date, slot, 1, reserved), false);
  assert.equal(slotFitsReservations(profile, "Drop-in visits", date, slot, 1,
    [{ ...reserved[0], serviceName: "Dog walking" }]), false);
  assert.equal(slotFitsReservations(profile, "Drop-in visits", date,
    { start: "10:00", end: "11:00", overnight: false }, 1, reserved), true);
});

test("one booking can carry separately validated times for each selected date", () => {
  const monday = nextWeekday(1);
  const tuesday = followingDate(monday);
  const morning = { start: "09:00", end: "12:00", overnight: false };
  const afternoon = { start: "13:00", end: "16:00", overnight: false };
  const profile = { ...validSitter, schedule: { ...validSitter.schedule,
    weekdays: [1, 2],
    weeklyWindows: { "1": [morning], "2": [afternoon] } } } as SitterInput;
  const input = { sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking" as const, dates: [monday, tuesday],
    timePreference: "09:00", timePreferences: { [monday]: "09:00", [tuesday]: "14:00" },
    careNotes: "", introPreferred: false };
  assert.equal(bookingRequestSchema.safeParse(input).success, true);
  assert.equal(bookingRequestSchema.safeParse({ ...input, timePreferences: { [monday]: "09:00" } }).success, false);
  assert.equal(bookingRequestSchema.safeParse({ ...input, timePreferences: { ...input.timePreferences,
    "2030-01-01": "09:00" } }).success, false);
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1),
    { occupied: [monday, tuesday] });
  assert.match(String(validateBookingAgainstSitter({ ...input, timePreferences: { ...input.timePreferences,
    [tuesday]: "09:00" } }, profile, new Map(), 1)), /time/);
  const entries = bookingScheduleEntries({ ...input, sitterName: "Sitter", ownerName: "Owner",
    ownerAddress: "Naga City", ownerContact: "owner@example.com", petCount: 1,
    pets: [], petDetails: "Milo", serviceDurationMinutes: 60 }, profile.listing.services[0]);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].starts_at.slice(11, 16), "01:00");
  assert.equal(entries[1].starts_at.slice(11, 16), "06:00");
});

test("booking rules use recurring windows and keep legacy and override precedence", () => {
  const monday = nextWeekday(1);
  const wednesday = nextWeekday(3);
  const morning = { start: "08:00", end: "11:00", overnight: false };
  const afternoon = { start: "13:00", end: "17:00", overnight: false };
  const profile: SitterInput = {
    ...validSitter,
    schedule: { ...validSitter.schedule, weeklyWindows: { "1": [morning, afternoon] } },
  } as SitterInput;
  const input = {
    sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking" as const,
    dates: [monday], timePreference: "13:00", careNotes: "", introPreferred: false,
  };
  assert.deepEqual(effectiveRanges(profile, monday), [morning, afternoon]);
  assert.deepEqual(effectiveRanges(profile, wednesday), [profile.schedule.weeklyRanges!["3"]]);
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1), { occupied: [monday] });
  assert.match(String(validateBookingAgainstSitter({ ...input, timePreference: "11:00" }, profile, new Map(), 1)), /time/);
  const override = { date: monday, closed: false, range: { start: "18:00", end: "21:00", overnight: false } };
  assert.deepEqual(effectiveRanges(profile, monday, override), [override.range]);
  const custom = { date: monday, closed: false, range: null, overrideType: "custom" as const, ranges: [afternoon] };
  assert.deepEqual(effectiveRanges(profile, monday, custom), [afternoon]);
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map([[monday, custom]]), 1), { occupied: [monday] });
  assert.match(String(validateBookingAgainstSitter({ ...input, timePreference: "08:00" }, profile,
    new Map([[monday, custom]]), 1)), /time/);
  const closed = { date: monday, closed: true, range: null, overrideType: "closed" as const, ranges: null };
  assert.deepEqual(effectiveRanges(profile, monday, closed), []);
  assert.deepEqual(effectiveRanges(profile, monday), [morning, afternoon]);
  const tuesday = followingDate(monday);
  assert.deepEqual(effectiveRanges(profile, tuesday), []);
  assert.deepEqual(effectiveRanges(profile, tuesday, { ...custom, date: tuesday }), [afternoon]);
});

test("ordinary service duration controls fit while starts remain 30 minutes apart", () => {
  const monday = nextWeekday(1);
  const input = {
    sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking" as const,
    dates: [monday], timePreference: "08:30", careNotes: "", introPreferred: false,
  };
  const profile = {
    ...validSitter,
    schedule: { ...validSitter.schedule, weeklyWindows: { "1": [
      { start: "08:00", end: "09:00", overnight: false },
    ] } },
    listing: { ...validSitter.listing, services: [{ ...validSitter.listing.services[0],
      scheduling: { durationMinutes: 30 } }] },
  } as SitterInput;
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1), { occupied: [monday] });
  assert.match(String(validateBookingAgainstSitter({ ...input, timePreference: "09:00" }, profile, new Map(), 1)), /time/);
  profile.listing.services[0].scheduling = { durationMinutes: 120 };
  assert.match(String(validateBookingAgainstSitter(input, profile, new Map(), 1)), /time/);
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1, 30), { occupied: [monday] });
  profile.schedule.weeklyWindows!["1"] = [{ start: "23:00", end: "01:00", overnight: true }];
  profile.listing.services[0].scheduling = { durationMinutes: 90 };
  assert.deepEqual(validateBookingAgainstSitter({ ...input, timePreference: "23:30" }, profile, new Map(), 1),
    { occupied: [monday, followingDate(monday)] });
});

test("server slots honor split windows, durations, overrides, capacity, occupancy and Manila time", () => {
  const date = "2026-12-15";
  const profile: SitterInput = { ...validSitter,
    schedule: { mode: "weekly", dates: [], weekdays: [2], weeklyWindows: { "2": [
        { start: "09:00", end: "12:00", overnight: false },
        { start: "14:00", end: "17:00", overnight: false },
      ] } },
    listing: { ...validSitter.listing, services: [{ ...validSitter.listing.services[0],
      scheduling: { durationMinutes: 60 } }] },
  } as SitterInput;
  const clock = { today: "2026-12-14", minute: 0 };
  const slots = bookableSlotsForDate(profile, "Dog walking", date, undefined, 1, new Set(), clock);
  assert.deepEqual(slots.map((slot) => slot.start), [
    "09:00", "09:30", "10:00", "10:30", "11:00", "14:00", "14:30", "15:00", "15:30", "16:00",
  ]);
  profile.listing.services[0].scheduling = { durationMinutes: 120 };
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1, new Set(), clock)
    .map((slot) => slot.start), ["09:00", "09:30", "10:00", "14:00", "14:30", "15:00"]);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, {
    date, closed: null, range: null, overrideType: "custom",
    ranges: [{ start: "18:00", end: "20:00", overnight: false }],
  }, 1, new Set(), clock).map((slot) => slot.start), ["18:00"]);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date,
    { date, closed: null, range: null, overrideType: "closed" }, 1, new Set(), clock), []);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 3, new Set(), clock), []);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1, new Set([date]), clock), []);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1, new Set(),
    { today: date, minute: 14 * 60 + 30 }).map((slot) => slot.start), ["15:00"]);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1, new Set(),
    { today: "2026-12-16", minute: 0 }), []);
  assert.equal(slotRequestSchema.safeParse({ sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Dog walking", dates: [date, date], petCount: 1 }).success, false);
  assert.deepEqual(manilaClock(new Date("2026-12-31T16:30:00Z")),
    { today: "2027-01-01", minute: 30, nowMs: new Date("2026-12-31T16:30:00Z").getTime() });
  profile.schedule.weeklyWindows!["2"] = [{ start: "23:00", end: "01:00", overnight: true }];
  profile.listing.services[0].scheduling = { durationMinutes: 60 };
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1,
    new Set([followingDate(date)]), clock).map((slot) => slot.start), ["23:00"]);
  assert.deepEqual(bookableSlotsForDate(profile, "Dog walking", date, undefined, 1,
    new Set(), clock).map((slot) => slot.start), ["23:00", "23:30"]);
});

test("overnight requests require a matching range on every care night", () => {
  const monday = nextWeekday(1);
  const tuesday = followingDate(monday);
  const profile: SitterInput = {
    ...validSitter,
    schedule: { mode: "custom", dates: [monday, tuesday], weekdays: [], dateRanges: {
      [monday]: { start: "20:00", end: "08:00", overnight: true },
      [tuesday]: { start: "20:00", end: "08:00", overnight: true },
    } },
    listing: { ...(validSitter as SitterInput).listing, longStayNights: 2, services: [
      { name: "Overnight care", description: "Stay with pets overnight", price: 1200, unit: "night" },
    ] },
  };
  const input = {
    sitterId: "sitter-b22576f1-0371-45a8-865e-829ee990174e",
    serviceName: "Overnight care" as const,
    dates: [monday, tuesday], timePreference: "20:00", careNotes: "", introPreferred: false,
  };
  assert.deepEqual(validateBookingAgainstSitter(input, profile, new Map(), 1), {
    timeEnd: "08:00", timeOvernight: true, occupied: [monday, tuesday, followingDate(tuesday)],
  });
  const entries = bookingScheduleEntries({ ...input,
    selectedPetIndices: [0], sitterName: "Sitter", ownerName: "Owner", ownerAddress: "Naga City",
    ownerContact: "owner@example.com", petCount: 1, pets: [], petDetails: "Milo",
    servicePrice: 1200, serviceUnit: "night", timeEnd: "08:00",
  }, profile.listing.services[0], "08:00");
  assert.deepEqual(entries.map((entry) => [entry.care_date, entry.duration_minutes, entry.rate_amount]),
    [[monday, 720, 1200], [tuesday, 720, 1200]]);
  assert.equal(entries[0].starts_at, new Date(`${monday}T20:00:00+08:00`).toISOString());
  assert.equal(entries[0].ends_at, new Date(`${followingDate(monday)}T08:00:00+08:00`).toISOString());
  profile.schedule.dateRanges![tuesday] = { start: "20:00", end: "07:00", overnight: true };
  assert.match(String(validateBookingAgainstSitter(input, profile, new Map(), 1)), /overnight/);
});
