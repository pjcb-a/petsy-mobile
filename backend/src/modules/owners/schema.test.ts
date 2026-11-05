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
