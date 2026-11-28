import assert from "node:assert/strict";
import test from "node:test";

import { businessSchema, reviewSchema } from "./schema.js";

const valid = {
  name: "Paws and Co.", description: "Pet grooming and supplies.",
  address: "Naga City, Camarines Sur", imageUris: [],
  services: [{ id: "grooming", name: "Grooming", category: "grooming-hygiene",
    description: "Bath and coat care", imageUris: [] }],
};

test("business input rejects device photo URIs and duplicate services", () => {
  assert.equal(businessSchema.safeParse(valid).success, true);
  assert.equal(businessSchema.safeParse({ ...valid, imageUris: ["file://private.jpg"] }).success, false);
  const photo = "c33576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg";
  assert.equal(businessSchema.safeParse({ ...valid, imagePaths: [photo] }).success, true);
  assert.equal(businessSchema.safeParse({ ...valid, imagePaths: ["other/file.jpg"] }).success, false);
  assert.equal(businessSchema.safeParse({ ...valid, logoPath: `business/c33576f1-0371-45a8-865e-829ee990174e/0b50cd38-5cd3-466a-8c90-72e157084d54.jpg` }).success, true);
  assert.equal(businessSchema.safeParse({ ...valid, logoPath: photo }).success, false);
  assert.equal(businessSchema.safeParse({ ...valid, services: [{ ...valid.services[0], imagePaths: [photo] }] }).success, true);
  assert.equal(businessSchema.safeParse({ ...valid, services: [...valid.services, valid.services[0]] }).success, false);
  assert.equal(reviewSchema.safeParse({ score: 5, comment: " Helpful staff " }).success, true);
  assert.equal(reviewSchema.safeParse({ score: 0, comment: "Good" }).success, false);
});
