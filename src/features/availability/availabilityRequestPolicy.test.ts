import assert from "node:assert/strict";
import test from "node:test";

import { shouldFetchOwnAvailability } from "./availabilityRequestPolicy";

test("only operational non-organization sitters fetch protected availability", () => {
  assert.equal(shouldFetchOwnAvailability("sitter", true, "independent"), true);
  assert.equal(shouldFetchOwnAvailability("sitter", false, "independent"), false);
  assert.equal(shouldFetchOwnAvailability("sitter", true, "organization"), false);
  assert.equal(shouldFetchOwnAvailability("owner", true, "independent"), false);
  assert.equal(shouldFetchOwnAvailability(null, false, null), false);
});
