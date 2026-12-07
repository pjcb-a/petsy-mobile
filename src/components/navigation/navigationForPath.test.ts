import assert from "node:assert/strict";
import test from "node:test";

import { navigationForPath } from "./navigationForPath";

test("public pages retain the authenticated workspace navigation", () => {
  assert.equal(navigationForPath("/sitters", "owner"), "sitters");
  assert.equal(navigationForPath("/stores/example", "owner"), "stores");
  assert.equal(navigationForPath("/stores", "pet-business"), "stores");
  assert.equal(navigationForPath("/sitters/example", "sitter"), null);
  assert.equal(navigationForPath("/stores", "visitor"), "stores");
});

test("role pages keep their assigned tab and unrelated private pages hide the bar", () => {
  assert.equal(navigationForPath("/inquiries", "owner"), "home");
  assert.equal(navigationForPath("/bookings/status/example", "owner"), "bookings");
  assert.equal(navigationForPath("/business/inquiries", "pet-business"), undefined);
  assert.equal(navigationForPath("/sitters/services", "sitter"), "services");
  assert.equal(navigationForPath("/admin/applications", "admin"), "applications");
  assert.equal(navigationForPath("/bookings", "visitor"), undefined);
});
