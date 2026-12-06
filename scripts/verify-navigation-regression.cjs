const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

function loadTypeScript(relativePath, dependencies = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (!(name in dependencies)) throw new Error(`Unexpected runtime import: ${name}`);
      return dependencies[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

const { navigationConfig } = loadTypeScript("src/components/navigation/navigationConfig.ts");
const { navigationForPath } = loadTypeScript("src/components/navigation/navigationForPath.ts", {
  "./navigationConfig": loadTypeScript("src/components/navigation/navigationConfig.ts"),
});
const { resolveRoleAccess } = loadTypeScript("src/features/roles/roleAccess.ts");
const { validMarketplaceIntent, marketplaceDestination } = loadTypeScript("src/features/roles/marketplaceIntent.ts");

test("service-card booking intent preserves a valid selected service through sign-in", () => {
  const bookingSitterId = "sitter-b22576f1-0371-45a8-865e-829ee990174e";
  const bookingServiceId = "00000000-0000-4000-8000-000000000301";
  const intent = validMarketplaceIntent({ bookingSitterId, bookingServiceId });
  assert.deepEqual(marketplaceDestination(intent), { pathname: "/bookings/new/[id]",
    params: { id: bookingSitterId, serviceId: bookingServiceId } });
  assert.deepEqual(validMarketplaceIntent({ bookingSitterId, bookingServiceId: "invalid" }), { bookingSitterId });
});

test("each role keeps its intended ordered destinations and distinct tab identifiers", () => {
  const expected = {
    visitor: ["/", "/sitters", "/stores", "/sign-in"],
    owner: ["/home", "/sitters", "/stores", "/bookings", "/settings"],
    sitter: ["/sitters/home", "/", "/sitters/inbox", "/sitters/calendar", "/sitters/services", "/settings"],
    "pet-business": ["/business/home", "/", "/business/inquiries", "/settings"],
    "provider-pending": ["/", "/sitters", "/stores", "/providers/application"],
    admin: ["/admin", "/admin/applications", "/admin/sitters", "/admin/businesses", "/admin/accounts"],
  };
  assert.deepEqual(Object.keys(navigationConfig), Object.keys(expected));
  for (const [mode, destinations] of Object.entries(expected)) {
    const items = navigationConfig[mode].items;
    assert.deepEqual(items.map((item) => item.href), destinations, mode);
    assert.equal(new Set(items.map((item) => item.id)).size, items.length, mode);
    assert.ok(items.every((item) => item.label && item.icon && item.activeIcon && item.access), mode);
  }
});

test("public discovery and profiles retain each current role's navigation", () => {
  const expected = {
    visitor: ["home", "sitters", "sitters", "stores", "stores"],
    owner: [null, "sitters", "sitters", "stores", "stores"],
    sitter: ["home", null, null, null, null],
    "pet-business": ["home", null, null, null, null],
    "provider-pending": ["home", "sitters", "sitters", "stores", "stores"],
    admin: [null, null, null, null, null],
  };
  const paths = ["/", "/sitters", "/sitters/sitter-123", "/stores", "/stores/business-123"];
  for (const [mode, selected] of Object.entries(expected)) {
    assert.deepEqual(paths.map((pathname) => navigationForPath(pathname, mode)), selected, mode);
  }
});

test("workspace and booking detail routes select only the permitted role's tab", () => {
  const cases = [
    ["/home", "owner", "home"],
    ["/pets", "owner", "settings"],
    ["/bookings", "owner", "bookings"],
    ["/bookings/status/booking-123", "owner", "bookings"],
    ["/bookings/receipt/booking-123", "owner", "bookings"],
    ["/sitters/home", "sitter", "dashboard"],
    ["/sitters/inbox", "sitter", "inbox"],
    ["/sitters/calendar", "sitter", "calendar"],
    ["/sitters/services", "sitter", "services"],
    ["/business/home", "pet-business", "dashboard"],
    ["/business/inquiries", "pet-business", "requests"],
    ["/admin", "admin", "dashboard"],
    ["/admin/applications", "admin", "applications"],
    ["/admin/sitters", "admin", "sitters"],
    ["/admin/businesses", "admin", "businesses"],
    ["/admin/accounts", "admin", "accounts"],
    ["/admin/activity", "admin", "dashboard"],
    ["/admin/notifications", "admin", "dashboard"],
    ["/providers/application", "provider-pending", "settings"],
  ];
  for (const [pathname, permittedMode, selected] of cases) {
    for (const mode of Object.keys(navigationConfig)) {
      assert.equal(navigationForPath(pathname, mode), mode === permittedMode ? selected : undefined, `${mode}: ${pathname}`);
    }
  }
  assert.equal(navigationForPath("/bookings/new/sitter-123", "owner"), undefined);
  assert.equal(navigationForPath("/bookings/rate/booking-123", "owner"), undefined);
  assert.equal(navigationForPath("/stores/business-123/inquire", "owner"), undefined);
});

test("role access waits for restoration and rejects unknown, stale, or mismatched identity", () => {
  const input = { userId: "account-1", accountId: "account-1", role: "owner", forRole: "owner", isReady: true, error: null };
  assert.equal(resolveRoleAccess(input), "allowed");
  assert.equal(resolveRoleAccess({ ...input, isReady: false }), "loading");
  assert.equal(resolveRoleAccess({ ...input, userId: undefined }), "error");
  assert.equal(resolveRoleAccess({ ...input, accountId: "account-2" }), "error");
  assert.equal(resolveRoleAccess({ ...input, error: "load failed" }), "error");
  assert.equal(resolveRoleAccess({ ...input, role: null }), "choose-role");
  assert.equal(resolveRoleAccess({ ...input, role: "sitter" }), "forbidden");
  assert.equal(resolveRoleAccess({ ...input, role: "pet-business" }), "forbidden");
  assert.equal(resolveRoleAccess({ ...input, role: "admin" }), "forbidden");
});
