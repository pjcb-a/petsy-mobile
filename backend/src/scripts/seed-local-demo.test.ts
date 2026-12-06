import assert from "node:assert/strict";
import { test } from "node:test";

import { assertLocalDemoTargets, localDemoAccounts } from "./seed-local-demo.js";

test("local demo identities cover each role with distinct emails", () => {
  assert.deepEqual(new Set(localDemoAccounts.map((account) => account.role)),
    new Set(["admin", "pet_owner", "pet_sitter", "pet_business_owner"]));
  assert.equal(new Set(localDemoAccounts.map((account) => account.email)).size,
    localDemoAccounts.length);
  assert.equal(localDemoAccounts.filter((account) => account.key === "petNanny").length, 1);
});

test("local demo seed refuses hosted and non-default database targets", () => {
  assert.doesNotThrow(() => assertLocalDemoTargets("http://127.0.0.1:54321",
    "postgresql://postgres:postgres@127.0.0.1:54322/postgres"));
  assert.throws(() => assertLocalDemoTargets("https://project.supabase.co",
    "postgresql://postgres:postgres@127.0.0.1:54322/postgres"));
  assert.throws(() => assertLocalDemoTargets("http://127.0.0.1:54321",
    "postgresql://postgres:postgres@remote.example:5432/postgres"));
  assert.throws(() => assertLocalDemoTargets("http://127.0.0.1:54321",
    "postgresql://postgres:postgres@127.0.0.1:5433/postgres"));
});
