const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync(path.join(__dirname, "../src/features/availability/dates.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleScope = { exports: {} };
vm.runInNewContext(compiled, { module: moduleScope, exports: moduleScope.exports, Date, String, Number });

const { datesInCalendarMonth, datesInCalendarWeek } = moduleScope.exports;

assert.deepEqual([...datesInCalendarWeek("2026-11-28")], [
  "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26",
  "2026-11-27", "2026-11-28", "2026-11-29",
]);
assert.deepEqual([...datesInCalendarWeek("2026-12-01")], [
  "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03",
  "2026-12-04", "2026-12-05", "2026-12-06",
]);
assert.equal(datesInCalendarMonth("2027-02-15").length, 28);
assert.deepEqual([datesInCalendarMonth("2028-02-15")[0], datesInCalendarMonth("2028-02-15").at(-1)], ["2028-02-01", "2028-02-29"]);
assert.deepEqual([datesInCalendarMonth("2026-12-20")[0], datesInCalendarMonth("2026-12-20").at(-1)], ["2026-12-01", "2026-12-31"]);
assert.equal(datesInCalendarWeek("2026-02-30").length, 0);
assert.equal(datesInCalendarMonth("2026-13-01").length, 0);

console.log("Booking date selection checks passed.");
