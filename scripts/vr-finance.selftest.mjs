// Self-test for lib/heartbeat/finance.ts (Value Returned finance). Run: node scripts/vr-finance.selftest.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const F = jiti(path.join(root, "lib/heartbeat/finance.ts"));
let n = 0;
const ok = (name, fn) => (fn(), n++, console.log("ok -", name));
const now = Date.parse("2026-12-11T20:00:00Z");
const months = [
  { month: "2026-09", total: 900 }, { month: "2026-10", total: 1000 },
  { month: "2026-11", total: 850 }, { month: "2026-12", total: 120 },
];

ok("baseline compare: latest full month (Nov) vs previous full month (Oct)", () => {
  const c = F.deriveSoftwareCut(months, now);
  assert.equal(c.latest, "2026-11");
  assert.equal(c.baseline, "2026-10");
  assert.equal(c.cut, 150);
  assert.equal(c.pct, 0.15);
  assert.equal(c.perDay, 5); // 150 / 30 days
  assert.equal(c.label, "vs October 2026");
});
ok("partial current month is never the latest", () => assert.notEqual(F.deriveSoftwareCut(months, now).latest, "2026-12"));
ok("spend rose: negative cut", () => assert.equal(F.deriveSoftwareCut([{ month: "2026-10", total: 100 }, { month: "2026-11", total: 130 }], now).cut, -30));
ok("missing data: null, empty, undefined", () => {
  assert.equal(F.deriveSoftwareCut(null, now), null);
  assert.equal(F.deriveSoftwareCut([], now), null);
  assert.equal(F.deriveSoftwareCut(undefined, now), null);
});
ok("only one full month: not derivable", () => assert.equal(F.deriveSoftwareCut([{ month: "2026-11", total: 5 }, { month: "2026-12", total: 1 }], now), null));
ok("gap (previous month missing): not derivable, no fake number", () => assert.equal(F.deriveSoftwareCut([{ month: "2026-09", total: 5 }, { month: "2026-11", total: 1 }], now), null));
ok("zero baseline: pct null", () => assert.equal(F.deriveSoftwareCut([{ month: "2026-10", total: 0 }, { month: "2026-11", total: 10 }], now).pct, null));
ok("year boundary baseline", () => assert.equal(F.deriveSoftwareCut([{ month: "2026-12", total: 9 }, { month: "2027-01", total: 4 }], Date.parse("2027-02-05T00:00:00Z")).baseline, "2026-12"));

const view = { spend: { value: 1500, source: "QuickBooks", period: "x", lastSync: "2026-12-11T10:00:00Z" }, months, topVendors: [] };
ok("restricted viewer: null (keeps Not measured · restricted)", () => assert.equal(F.financeForViewer(false, view, now), null));
ok("allowed viewer gets spend + cut", () => {
  const f = F.financeForViewer(true, view, now);
  assert.equal(f.spend.value, 1500);
  assert.equal(f.cut.cut, 150);
});

ok("period label: future end clamps to today + (month to date)", () => assert.equal(F.displayPeriod("2026-07-01 to 2026-12-31", now), "2026-07-01 to 2026-12-11 (month to date)"));
ok("period label: past end stays as is", () => assert.equal(F.displayPeriod("2026-07-01 to 2026-11-30", now), "2026-07-01 to 2026-11-30"));
ok("period label: non-range text untouched", () => assert.equal(F.displayPeriod("as of today", now), "as of today"));
ok("refresh query end date is today, not month end", () => {
  const src = fs.readFileSync(path.join(root, "lib/heartbeat/refresh.ts"), "utf8");
  assert.match(src, /getUTCMonth\(\), now\.getUTCDate\(\)/);
  assert.doesNotMatch(src, /getUTCMonth\(\) \+ 1, 0/);
});

ok("banner: before any sync keeps the fallback", () => assert.equal(F.connectedBanner([null, null], "fallback"), "fallback"));
ok("banner: after a sync shows newest last sync in PT", () =>
  assert.equal(F.connectedBanner([null, "2026-12-11T18:00:00Z", "2026-12-10T18:00:00Z"], "x"), "QuickBooks connected · last sync Dec 11, 10:00 AM PT"));

ok("Pacific month boundary: UTC already Dec, PT still Nov", () => {
  const edge = Date.parse("2026-12-01T03:00:00Z"); // Nov 30 19:00 PT
  const m = [{ month: "2026-09", total: 5 }, { month: "2026-10", total: 10 }, { month: "2026-11", total: 8 }];
  assert.equal(F.deriveSoftwareCut(m, edge).latest, "2026-10"); // Nov is still the current month in PT
  assert.equal(F.deriveSoftwareCut(m, Date.parse("2026-12-01T09:00:00Z")).latest, "2026-11");
  assert.match(F.displayPeriod("2026-11-01 to 2026-11-30", edge), /month to date/);
});
console.log(`${n} passed`);
