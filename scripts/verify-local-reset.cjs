const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const keys = {
  profiles: "@petsy/profiles/v1",
  bookings: "@petsy/booking-requests/v1",
  drafts: "@petsy/care-request-drafts/v1",
  reviews: "@petsy/business-reviews/v1",
  overrides: "@petsy/availability-overrides/v2",
  legacy: "@petsy/unavailable-dates/v1",
  times: "@petsy/availability-times/v1",
  ranges: "@petsy/availability-ranges/v1",
  role: "@petsy/active-role/v1",
  account: "@petsy/local-account-id/v1",
  marker: "@petsy/user-changes/v1/local-account",
  unrelated: "other-app-data",
};

const original = new Map(
  Object.entries(keys).map(([name, key]) => [key, `${name}-value`]),
);

function sortedEntries(values) {
  return [...values].sort(([left], [right]) => left.localeCompare(right));
}

function fakeStorage(initial) {
  const values = new Map(initial);
  return {
    values,
    failRemoveOnce: false,
    async multiGet(requested) {
      return requested.map((key) => [key, values.get(key) ?? null]);
    },
    async multiSet(entries) {
      for (const [key, value] of entries) values.set(key, value);
    },
    async multiRemove(requested) {
      for (const key of requested) {
        values.delete(key);
        if (this.failRemoveOnce) {
          this.failRemoveOnce = false;
          throw new Error("write failed");
        }
      }
    },
  };
}

function loadReset(storage) {
  const source = fs.readFileSync(
    path.join(__dirname, "../src/features/settings/resetLocalData.ts"),
    "utf8",
  );
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  const dependencies = {
    "@react-native-async-storage/async-storage": {
      __esModule: true,
      default: storage,
    },
    "@/features/availability/AvailabilityStore": {
      AVAILABILITY_STORAGE_KEYS: {
        overrides: keys.overrides,
        legacy: keys.legacy,
        times: keys.times,
        ranges: keys.ranges,
      },
    },
    "@/features/bookings/BookingStore": {
      BOOKING_STORAGE_KEY: keys.bookings,
      LEGACY_BOOKING_DRAFT_STORAGE_KEY: keys.drafts,
    },
    "@/features/businesses/BusinessReviewsStore": {
      BUSINESS_REVIEWS_STORAGE_KEY: keys.reviews,
    },
    "@/features/profiles/ProfileStore": {
      PROFILE_STORAGE_KEY: keys.profiles,
    },
    "@/features/roles/RoleStore": {
      ROLE_STORAGE_KEY: keys.role,
    },
  };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected import ${name}`);
      return dependencies[name];
    },
    module,
    module.exports,
  );
  return module.exports.resetLocalData;
}

async function main() {
  const storage = fakeStorage(original);
  await loadReset(storage)("local-account");
  assert.deepEqual(
    [...storage.values],
    [
      [keys.account, original.get(keys.account)],
      [keys.unrelated, original.get(keys.unrelated)],
    ],
  );

  const retryStorage = fakeStorage(original);
  retryStorage.failRemoveOnce = true;
  const reset = loadReset(retryStorage);
  await assert.rejects(reset("local-account"));
  assert.deepEqual(sortedEntries(retryStorage.values), sortedEntries(original));
  await reset("local-account");
  assert.equal(retryStorage.values.has(keys.profiles), false);
  assert.equal(retryStorage.values.get(keys.account), original.get(keys.account));
  console.log("Local data reset isolation, rollback, and retry passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
