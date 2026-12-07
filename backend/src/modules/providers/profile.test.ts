import assert from "node:assert/strict";
import test from "node:test";
import type pg from "pg";

import { providerOperationalProfileComplete, providerProfileComplete } from "./profile.js";

test("a short independent application can be reviewed but cannot activate without a full listing", async () => {
  let profile: Record<string, unknown> = {
    name: "Pilot Independent Sitter", address: "123 Test Street",
    description: "I provide attentive pet care in the pilot area.",
  };
  const client = { query: async () => ({ rows: [{
    provider_classification: "independent", profile,
  }] }) } as unknown as pg.PoolClient;

  assert.equal(await providerProfileComplete(client, "test-id", "pet_sitter"), true);
  assert.equal(await providerOperationalProfileComplete(client, "test-id", "pet_sitter"), false);
  profile = { name: "Incomplete", address: "Naga", description: "Short" };
  assert.equal(await providerProfileComplete(client, "test-id", "pet_sitter"), false);
});
