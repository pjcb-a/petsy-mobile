import assert from "node:assert/strict";
import test from "node:test";

import { connectionStringForPool } from "./db.js";

test("the project direct URL uses its IPv4 Session pooler for server queries", () => {
  const result = new URL(connectionStringForPool(
    "postgresql://postgres:example@db.wsokusthgpeslymriegx.supabase.co:5432/postgres",
  ));
  assert.equal(result.hostname, "aws-0-ap-southeast-2.pooler.supabase.com");
  assert.equal(result.username, "postgres.wsokusthgpeslymriegx");
  assert.equal(result.password, "example");
  assert.equal(result.port, "5432");
  assert.equal(result.searchParams.get("sslmode"), "require");
  assert.equal(result.searchParams.get("uselibpqcompat"), "true");

  const customUrl = "postgresql://user:example@custom.example:5432/postgres";
  assert.equal(connectionStringForPool(customUrl), customUrl);
});
