// Self-test for lib/pacific-time.ts. Run: node scripts/pacific-time.selftest.mjs
import { createRequire } from "node:module";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const P = jiti(path.join(root, "lib/pacific-time.ts"));
let n = 0;
const ok = (name, fn) => (fn(), n++, console.log("ok -", name));

ok("summer (PDT): 14:00 UTC is 7 AM Pacific, 15:00 UTC is not", () => {
  assert.equal(P.isPacificHour(7, new Date("2026-07-15T14:00:00Z")), true);
  assert.equal(P.isPacificHour(7, new Date("2026-07-15T15:00:00Z")), false);
});
ok("winter (PST): 15:00 UTC is 7 AM Pacific, 14:00 UTC is not", () => {
  assert.equal(P.isPacificHour(7, new Date("2026-12-05T15:15:00Z")), true);
  assert.equal(P.isPacificHour(7, new Date("2026-12-05T14:15:00Z")), false);
});
ok("exactly one of the two UTC hours runs, every day of the year", () => {
  for (let d = 0; d < 366; d++) {
    const day = new Date(Date.UTC(2026, 0, 1 + d));
    const runs = [14, 15].filter((h) => P.isPacificHour(7, new Date(day.getTime() + h * 3600e3)));
    assert.equal(runs.length, 1, day.toISOString());
  }
});
ok("pacificHour gives 0-23", () => {
  assert.equal(P.pacificHour(new Date("2026-12-05T08:30:00Z")), 0);
  assert.equal(P.pacificHour(new Date("2026-12-05T07:30:00Z")), 23);
});
console.log(`${n}/${n} pass`);
