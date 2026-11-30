import assert from "node:assert/strict";
import test from "node:test";

import { bookingRequestSchema, effectiveRanges, followingDate, occupiedDates, validateBookingAgainstSitter } from "./rules.js";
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
  profile.schedule.dateRanges![tuesday] = { start: "20:00", end: "07:00", overnight: true };
  assert.match(String(validateBookingAgainstSitter(input, profile, new Map(), 1)), /overnight/);
});
