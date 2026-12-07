import assert from "node:assert/strict";
import test from "node:test";

import { ownerSchema } from "./schema.js";

const owner = {
  name: "Nina Villanueva",
  email: "nina@example.com",
  address: "Barangay San Felipe, Naga City",
  petCount: 1,
  pets: [{
    name: "Milo",
    petType: "Dog",
    gender: "Boy",
    birthday: "",
    ageRange: null,
    breed: "Mixed breed",
    temperament: "Playful",
    details: "Enjoys short walks.",
    careNeeds: "",
    imageUri: null,
  }],
};

test("owner and pet data follows the current setup fields", () => {
  assert.equal(ownerSchema.safeParse(owner).success, true);
  assert.equal(ownerSchema.safeParse({ ...owner, petCount: 0, pets: [] }).success, true);
  assert.equal(ownerSchema.safeParse({ ...owner, petCount: 2 }).success, false);
  assert.equal(ownerSchema.safeParse({ ...owner, email: "invalid" }).success, false);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0], imageUri: "file://local-photo" }] }).success, false);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0], photoPath: "other/file.jpg" }] }).success, false);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0], photoPath: "b22576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg" }] }).success, true);
});

test("pet weight accepts unknown and positive decimal kilograms only", () => {
  const withWeight = (weightKg: unknown) => ({ ...owner, pets: [{ ...owner.pets[0], weightKg }] });
  assert.equal(ownerSchema.safeParse(owner).success, true); // Legacy pet without a weight.
  assert.equal(ownerSchema.safeParse(withWeight(null)).success, true);
  assert.equal(ownerSchema.safeParse(withWeight(12)).success, true);
  assert.equal(ownerSchema.safeParse(withWeight(12.5)).success, true);
  for (const invalid of [0, -0.5, Number.NaN, Number.POSITIVE_INFINITY, "12.5", ""])
    assert.equal(ownerSchema.safeParse(withWeight(invalid)).success, false);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0],
    weightKg: 10, weightUpdatedAt: "2026-12-06T08:00:00.000Z" }] }).success, true);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0],
    weightKg: 10, weightUpdatedAt: "not-a-date" }] }).success, false);
});

test("pet size categories accept only the supported weight bands", () => {
  for (const category of ["Small", "Medium", "Large", "XL/Giant"])
    assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0], sizeCategory: category }] }).success, true);
  assert.equal(ownerSchema.safeParse({ ...owner, pets: [{ ...owner.pets[0], sizeCategory: "XXL" }] }).success, false);
});
