import assert from "node:assert/strict";
import test from "node:test";

import { classifyPetSize, DOG_WEIGHT_BANDS, parseWeightKgInput, petSizeCategoryForWeight } from "./petWeight";

const dogPolicy = { petType: "Dog" as const, bands: DOG_WEIGHT_BANDS };

test("weight input distinguishes unknown from invalid and accepts decimal kilograms", () => {
  assert.deepEqual(parseWeightKgInput(""), { valid: true, weightKg: null });
  assert.deepEqual(parseWeightKgInput("  "), { valid: true, weightKg: null });
  assert.deepEqual(parseWeightKgInput("12"), { valid: true, weightKg: 12 });
  assert.deepEqual(parseWeightKgInput("12.5"), { valid: true, weightKg: 12.5 });
  assert.deepEqual(parseWeightKgInput(".5"), { valid: true, weightKg: 0.5 });
  for (const input of ["0", "-1", "abc", "12kg", "1e309", "Infinity", "1,000"])
    assert.equal(parseWeightKgInput(input).valid, false);
});

test("approved dog bands have continuous kilogram boundaries only with an applicable policy", () => {
  for (const [weightKg, expected] of [
    [0.5, "Small"], [10, "Small"], [10.01, "Medium"], [26, "Medium"],
    [26.01, "Large"], [45, "Large"], [45.01, "XL/Giant"],
  ] as const) assert.equal(classifyPetSize("Dog", weightKg, dogPolicy), expected);
  assert.equal(classifyPetSize("Dog", 10, null), null);
  assert.equal(classifyPetSize("Cat", 10, dogPolicy), null);
  assert.equal(classifyPetSize("Dog", null, dogPolicy), null);
  assert.equal(classifyPetSize("Dog", 0, dogPolicy), null);
  assert.equal(classifyPetSize("Dog", Number.NaN, dogPolicy), null);
});

test("legacy numeric weights display in their approved size category", () => {
  for (const [weight, expected] of [[10, "Small"], [10.01, "Medium"],
    [26, "Medium"], [26.01, "Large"], [45, "Large"], [45.01, "XL/Giant"]] as const)
    assert.equal(petSizeCategoryForWeight(weight), expected);
  assert.equal(petSizeCategoryForWeight(null), null);
});
