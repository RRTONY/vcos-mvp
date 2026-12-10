// Self-test for lib/value-returned-labels.ts (M32). Run: node scripts/value-returned-labels.selftest.mjs
import { createRequire } from "node:module";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const L = jiti(path.join(root, "lib/value-returned-labels.ts"));
let n = 0;
const ok = (name, fn) => (fn(), n++, console.log("ok -", name));
const now = Date.parse("2026-12-11T20:00:00Z");
const ago = (h) => new Date(now - h * 36e5).toISOString();
const feed = (h) => ({ fetchedAt: h == null ? null : ago(h), data: { x: 1 } });

ok("fresh under 24h: no stale label", () => assert.equal(L.staleLabel(feed(2), now), null));
ok("exactly 24h is still fresh", () => assert.equal(L.staleLabel(feed(24), now), null));
ok("24h + 1 min is stale", () => assert.match(L.staleLabel({ fetchedAt: new Date(now - 24 * 36e5 - 6e4).toISOString(), data: 1 }, now), /^Stale · last sync Dec 10, \d+:\d\d (AM|PM) PT$/));
ok("stale shows Pacific date time", () => assert.equal(L.staleLabel({ fetchedAt: "2026-12-03T23:30:00Z", data: 1 }, now), "Stale · last sync Dec 3, 3:30 PM PT"));
ok("summer time shows PDT offset as PT", () => assert.equal(L.staleLabel({ fetchedAt: "2026-07-01T19:00:00Z", data: 1 }, Date.parse("2026-07-03T20:00:00Z")), "Stale · last sync Jul 1, 12:00 PM PT"));
ok("no data = Not measured", () => assert.equal(L.staleLabel({ fetchedAt: null, data: null }, now), "Not measured"));
ok("data null with a time = Not measured", () => assert.equal(L.staleLabel({ fetchedAt: ago(1), data: null }, now), "Not measured"));
ok("data without a time = stale, unknown sync", () => assert.equal(L.staleLabel({ fetchedAt: null, data: 1 }, now), "Stale · last sync unknown"));
ok("periodLabel keeps 'yesterday' only when fresh", () => assert.equal(L.periodLabel(feed(3), "yesterday", now), "yesterday"));
ok("periodLabel never says yesterday when stale", () => assert.doesNotMatch(L.periodLabel(feed(100), "yesterday", now), /yesterday/));
ok("periodLabel missing = n/a (Not measured only in badge)", () => assert.equal(L.periodLabel({ fetchedAt: null, data: null }, "yesterday", now), "n/a"));
ok("periodLabel stale defaults to n/a (no unverified day)", () => assert.equal(L.periodLabel(feed(100), "yesterday", now), "n/a"));
ok("periodLabel stale uses the snapshot's own range when given", () => assert.equal(L.periodLabel(feed(100), "yesterday", now, "2026-11-01 to 2026-11-28"), "2026-11-01 to 2026-11-28"));
ok("feedBadge fresh", () => assert.deepEqual(L.feedBadge(feed(2), now), { state: "live", text: "live" }));
ok("feedBadge stale: class state and text agree", () => { const b = L.feedBadge(feed(100), now); assert.equal(b.state, "stale"); assert.match(b.text, /^Stale/); });
ok("feedBadge no data: missing + Not measured", () => assert.deepEqual(L.feedBadge({ fetchedAt: null, data: null }, now), { state: "missing", text: "Not measured" }));
ok("feedBadge data without time: stale, never live", () => assert.equal(L.feedBadge({ fetchedAt: null, data: 1 }, now).state, "stale"));
console.log(`${n} passed`);
