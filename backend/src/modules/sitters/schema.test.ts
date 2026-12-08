import assert from "node:assert/strict";
import test from "node:test";

import { parseSitterProfile, sitterSchema, serviceSchedulingSchema } from "./schema.js";
import { datedWindowMapSchema, weeklyWindowMapSchema } from "./availability-schema.js";
import { validSitter } from "../../testing/sitter-fixture.js";

test("payment info is optional and validates bounded profile fields", () => {
  const paymentInfo = { bankName: "Test Bank", bankAccountNumber: "000000000000",
    bankAccountName: "Test Account", gcashNumber: "+639000000000", gcashAccountName: "Test Account",
    depositInstruction: "Test deposit instruction.", finalBalanceInstruction: "Test balance instruction." };
  assert.equal(sitterSchema.safeParse({ ...validSitter, paymentInfo }).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, paymentInfo: {
    ...paymentInfo, bankAccountNumber: "1".repeat(51),
  } }).success, false);
});

test("sitter profile requires complete times, valid ranges, and consistent services", () => {
  assert.equal(sitterSchema.safeParse(validSitter).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, photoPath: "sitter/b22576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg" }).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, photoPath: "other/file.jpg" }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    mode: "custom", dates: ["2026-11-02"], weekdays: [],
    dateRanges: { "2026-11-02": { start: "20:00", end: "08:00", overnight: true } },
  } }).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    mode: "custom", dates: ["2026-02-30"], weekdays: [],
    dateRanges: { "2026-02-30": { start: "08:00", end: "17:00", overnight: false } },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: { ...validSitter.schedule, weekdays: [1, 2] } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: { ...validSitter.schedule,
    weeklyRanges: { "1": { start: "17:00", end: "08:00", overnight: false }, "3": { start: "08:00", end: "17:00", overnight: false } },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, listing: { ...validSitter.listing,
    services: [...validSitter.listing.services, validSitter.listing.services[0]],
  } }).success, false);
});

test("scheduling foundation validates distinct windows and service settings", () => {
  const morning = { start: "08:00", end: "11:00", overnight: false };
  const afternoon = { start: "11:00", end: "17:00", overnight: false };
  assert.equal(weeklyWindowMapSchema.safeParse({ "1": [morning, afternoon], "2": [] }).success, true);
  assert.equal(datedWindowMapSchema.safeParse({ "2026-12-01": [morning] }).success, true);
  assert.equal(weeklyWindowMapSchema.safeParse({ "7": [morning] }).success, false);
  assert.equal(datedWindowMapSchema.safeParse({ "2026-02-30": [morning] }).success, false);
  assert.equal(weeklyWindowMapSchema.safeParse({ "1": [morning, { ...afternoon, start: "10:30" }] }).success, false);
  assert.equal(weeklyWindowMapSchema.safeParse({ "1": [afternoon, morning] }).success, false);
  assert.equal(weeklyWindowMapSchema.safeParse({ "1": [{ ...morning, end: "07:00" }] }).success, false);
  assert.equal(serviceSchedulingSchema.safeParse({
    durationMinutes: 60, maxConcurrentAppointments: 1, minNoticeMinutes: 0, bufferMinutes: 0,
  }).success, true);
  assert.equal(serviceSchedulingSchema.safeParse({ maxConcurrentAppointments: 0 }).success, false);
  assert.equal(serviceSchedulingSchema.safeParse({ durationMinutes: -1 }).success, false);
  assert.equal(serviceSchedulingSchema.safeParse({ durationMinutes: 1441 }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, listing: { ...validSitter.listing,
    services: [{ ...validSitter.listing.services[0], scheduling: { durationMinutes: 30 } }],
  } }).success, true);
});

test("overnight-only profiles use independent check-in and check-out windows", () => {
  const overnight = { name: "Overnight care", description: "Stay with pets overnight",
    price: 1200, unit: "night", scheduling: { overnightAvailability: {
      weekdays: [1, 2], checkIn: { start: "18:00", end: "20:00" },
      checkOut: { start: "07:00", end: "10:00" },
    } } };
  const profile = { ...validSitter, schedule: { mode: "none", dates: [], weekdays: [] },
    listing: { ...validSitter.listing, longStayNights: 3, services: [overnight] } };
  assert.equal(sitterSchema.safeParse(profile).success, true);
  assert.equal(sitterSchema.safeParse({ ...profile, listing: { ...profile.listing,
    services: [validSitter.listing.services[0], overnight] } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...profile, listing: { ...profile.listing, services: [{
    ...overnight, scheduling: { overnightAvailability: { ...overnight.scheduling.overnightAvailability,
      checkOut: { start: "10:00", end: "07:00" } } },
  }] } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...profile, listing: { ...profile.listing, services: [{
    ...overnight, scheduling: { overnightAvailability: { ...overnight.scheduling.overnightAvailability,
      weekdays: [1, 1] } },
  }] } }).success, false);
});

test("organization profiles do not require published date or overnight availability", () => {
  const profile = { ...validSitter,
    schedule: { mode: "none", dates: [], weekdays: [] },
    listing: { ...validSitter.listing, longStayNights: 3, services: [{
      name: "Overnight care", description: "Stay with pets overnight", price: 1200, unit: "night",
    }] },
  };
  assert.equal(parseSitterProfile(profile, "organization").success, true);
  assert.equal(parseSitterProfile(profile, "independent").success, false);
});

test("sitter weekly schedule accepts multiple windows and rejects empty or overlapping available days", () => {
  const morning = { start: "08:00", end: "11:00", overnight: false };
  const afternoon = { start: "13:00", end: "17:00", overnight: false };
  const schedule = {
    ...validSitter.schedule,
    weeklyWindows: { "1": [morning, afternoon], "3": [morning] },
  };
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule }).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    ...schedule, weeklyWindows: { ...schedule.weeklyWindows, "1": [] },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    ...schedule, weeklyWindows: { ...schedule.weeklyWindows, "1": [morning, { ...afternoon, start: "10:30" }] },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    ...schedule, weeklyWindows: { ...schedule.weeklyWindows, "1": [morning, morning] },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: {
    ...schedule, weeklyWindows: { ...schedule.weeklyWindows, "2": [morning] },
  } }).success, false);
});

test("all seven weekdays retain distinct hours and split windows", () => {
  const windows = Object.fromEntries(Array.from({ length: 7 }, (_, day) => [String(day), [
    { start: `${String(day + 7).padStart(2, "0")}:00`, end: `${String(day + 9).padStart(2, "0")}:00`, overnight: false },
    { start: `${String(day + 10).padStart(2, "0")}:00`, end: `${String(day + 12).padStart(2, "0")}:00`, overnight: false },
  ]]));
  const schedule = { mode: "weekly", dates: [], weekdays: [0, 1, 2, 3, 4, 5, 6], weeklyWindows: windows };
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule }).success, true);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: { ...schedule,
    weeklyWindows: { ...windows, "6": [windows[6][0], { ...windows[6][1], start: windows[6][0].start.slice(0, 2) + ":30" }] },
  } }).success, false);
  assert.equal(sitterSchema.safeParse({ ...validSitter, schedule: { ...schedule,
    weekdays: schedule.weekdays.filter((day) => day !== 0) },
  }).success, false);
});
