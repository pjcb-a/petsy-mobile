import assert from "node:assert/strict";
import test from "node:test";

import { sitterSchema } from "./schema.js";
import { validSitter } from "../../testing/sitter-fixture.js";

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
