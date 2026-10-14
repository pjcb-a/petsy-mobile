const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const keys = {
  profiles: "@petsy/profiles/v1",
  bookings: "@petsy/booking-requests/v1",
  reviews: "@petsy/business-reviews/v1",
  overrides: "@petsy/availability-overrides/v2",
  legacy: "@petsy/unavailable-dates/v1",
  times: "@petsy/availability-times/v1",
  ranges: "@petsy/availability-ranges/v1",
  role: "@petsy/active-role/v1",
  account: "@petsy/local-account-id/v1",
  marker: "@petsy/user-changes/v1/local-demo",
};
const original = new Map([
  [keys.profiles, JSON.stringify({
    owner: { name: "Demo", email: "demo@example.com" },
    sitter: { name: "Demo sitter" },
    business: { id: "other-business", ownerAccountId: "other-account" },
  })],
  [keys.bookings, JSON.stringify([
    { id: "demo-owner-pending", ownerContact: "demo@example.com" },
    { id: "my-booking", ownerAccountId: "local-demo", ownerContact: "old@example.com" },
    { id: "other-booking", ownerAccountId: "other-account", ownerContact: "demo@example.com" },
  ])],
  [keys.reviews, JSON.stringify([
    { id: "my-review", reviewerAccountId: "local-demo" },
    { id: "other-review", reviewerAccountId: "other-account" },
  ])],
  [keys.overrides, JSON.stringify({ "mika-reyes": { "2026-10-20": true }, other: { "2026-10-21": true } })],
  [keys.role, "owner"],
  [keys.account, "local-demo"],
  [keys.marker, "true"],
]);

function loadReset(storage) {
  const source = fs.readFileSync(path.join(__dirname, "../src/features/demo/resetDemoData.ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const dependencies = {
    "@react-native-async-storage/async-storage": { __esModule: true, default: storage },
    "@/features/availability/AvailabilityStore": { AVAILABILITY_STORAGE_KEYS: {
      overrides: keys.overrides, legacy: keys.legacy, times: keys.times, ranges: keys.ranges,
    } },
    "@/features/bookings/BookingStore": { BOOKING_STORAGE_KEY: keys.bookings },
    "@/features/businesses/BusinessReviewsStore": { BUSINESS_REVIEWS_STORAGE_KEY: keys.reviews },
    "@/features/profiles/ProfileStore": { PROFILE_STORAGE_KEY: keys.profiles },
    "@/features/roles/RoleStore": { ROLE_STORAGE_KEY: keys.role },
    "@/features/sitters/sampleSitters": { CURRENT_SITTER_ID: "mika-reyes" },
    "./userChanges": { userChangesKey: () => keys.marker },
  };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import ${name}`);
      return dependencies[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

function fakeStorage(initial) {
  const values = new Map(initial);
  return {
    values,
    failRemoveOnce: false,
    async getItem(key) { return values.get(key) ?? null; },
    async multiGet(requested) { return requested.map((key) => [key, values.get(key) ?? null]); },
    async multiSet(entries) { for (const [key, value] of entries) values.set(key, value); },
    async multiRemove(requested) { for (const key of requested) values.delete(key); },
    async removeItem(key) {
      if (this.failRemoveOnce) { this.failRemoveOnce = false; throw new Error("write failed"); }
      values.delete(key);
    },
  };
}

function loadUserChanges(storage) {
  const source = fs.readFileSync(path.join(__dirname, "../src/features/demo/userChanges.ts"), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    () => ({ __esModule: true, default: storage }),
    module,
    module.exports,
  );
  return module.exports;
}

async function main() {
  const untouched = fakeStorage(new Map([[keys.bookings, original.get(keys.bookings)]]));
  assert.equal(await loadUserChanges(untouched).hasUserChanges("local-demo"), false);
  await loadUserChanges(untouched).persistUserChange([[keys.profiles, "saved"]], "local-demo");
  assert.equal(await loadUserChanges(untouched).hasUserChanges("local-demo"), true);

  const storage = fakeStorage(original);
  const { resetDemoData } = loadReset(storage);
  await resetDemoData("local-demo", "demo@example.com");
  assert.equal(storage.values.get(keys.account), "local-demo");
  assert.equal(storage.values.has(keys.role), false);
  assert.equal(storage.values.get(keys.marker), "false");
  assert.equal(JSON.parse(storage.values.get(keys.profiles)).owner, null);
  assert.equal(JSON.parse(storage.values.get(keys.profiles)).sitter, null);
  assert.equal(JSON.parse(storage.values.get(keys.profiles)).business.id, "other-business");
  assert.deepEqual(JSON.parse(storage.values.get(keys.bookings)).map((item) => item.id), ["other-booking"]);
  assert.deepEqual(JSON.parse(storage.values.get(keys.reviews)).map((item) => item.id), ["other-review"]);
  assert.deepEqual(JSON.parse(storage.values.get(keys.overrides)), { other: { "2026-10-21": true } });

  const retryStorage = fakeStorage(original);
  retryStorage.failRemoveOnce = true;
  const retryReset = loadReset(retryStorage).resetDemoData;
  await assert.rejects(retryReset("local-demo", "demo@example.com"));
  assert.deepEqual([...retryStorage.values], [...original]);
  await retryReset("local-demo", "demo@example.com");
  assert.equal(retryStorage.values.get(keys.marker), "false");
  console.log("Demo change eligibility, reset isolation, rollback, and retry passed.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
