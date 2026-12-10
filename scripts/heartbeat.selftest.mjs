// Self-test for lib/heartbeat/*. Run: node scripts/heartbeat.selftest.mjs
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const A = jiti(path.join(root, "lib/heartbeat/access.ts"));
const F = jiti(path.join(root, "lib/heartbeat/freshness.ts"));
const Q = jiti(path.join(root, "lib/heartbeat/qbo-client.ts"));
const S = jiti(path.join(root, "lib/heartbeat/software-spend.ts"));
const C = jiti(path.join(root, "lib/heartbeat/token-crypto.ts"));
let n = 0;
const ok = async (name, fn) => (await fn(), n++, console.log("ok -", name));

await ok("gate: owner always; listed user yes; admin not listed no", () => {
  assert.equal(A.canSeeHeartbeat("tony", "owner", ""), true);
  assert.equal(A.canSeeHeartbeat("sam", "user", "sam, Bob"), true);
  assert.equal(A.canSeeHeartbeat("bob", "admin", "sam"), false);
});
await ok("gate: empty or missing env denies everyone but owner", () => {
  assert.equal(A.canSeeHeartbeat("sam", "admin", ""), false);
  assert.equal(A.canSeeHeartbeat("sam", "user", undefined), false);
  assert.equal(A.canSeeHeartbeat(null, "user", "sam"), false);
});
await ok("every heartbeat API route and the page check the gate", () => {
  for (const f of ["app/api/heartbeat/route.ts", "app/api/heartbeat/refresh/route.ts", "app/heartbeat/page.tsx"])
    assert.match(fs.readFileSync(path.join(root, f), "utf8"), /canSeeHeartbeat\(/, f);
});

const now = Date.parse("2026-12-10T12:00:00Z");
const m = (value, lastSync) => ({ value, source: "QuickBooks", period: "x", lastSync });
await ok("freshness: null value is Not measured", () => assert.equal(F.freshness(m(null, null), now), "Not measured"));
await ok("freshness: 25h old is Stale", () => assert.equal(F.freshness(m(5, "2026-12-09T11:00:00Z"), now), "Stale"));
await ok("freshness: 1h old is Fresh", () => assert.equal(F.freshness(m(5, "2026-12-10T11:00:00Z"), now), "Fresh"));

await ok("token crypto round trip, wrong key fails", () => {
  const b = C.encryptToken("refresh-abc", "k1");
  assert.equal(C.decryptToken(b, "k1"), "refresh-abc");
  assert.equal(C.decryptToken(b, "k2"), null);
});

const env = { QBO_CLIENT_ID: "id", QBO_CLIENT_SECRET: "sec", QBO_REALM_ID: "123", QBO_REFRESH_TOKEN: "r0", QBO_ENVIRONMENT: "sandbox", HEARTBEAT_TOKEN_KEY: "key" };
const calls = [];
const fakeFetch = async (url, init) => {
  calls.push({ url: String(url), method: init?.method ?? "GET" });
  if (String(url).includes("oauth.platform.intuit.com"))
    return { ok: true, json: async () => ({ access_token: "acc", refresh_token: "r1" }) };
  return { ok: true, json: async () => ({ Rows: { Row: [] } }) };
};
let saved = null;
const store = { load: async () => saved, save: async (b) => (saved = b) };

await ok("qbo-client: only POST is the Intuit token refresh; reports are GET", async () => {
  const q = await Q.openQbo({ env, fetchImpl: fakeFetch, store });
  assert.equal(q.ok, true);
  for (const r of Q.ALLOWED_REPORTS) await q.report(r);
  const posts = calls.filter((c) => c.method !== "GET");
  assert.equal(posts.length, 1);
  assert.match(posts[0].url, /^https:\/\/oauth\.platform\.intuit\.com\//);
  assert.ok(calls.filter((c) => c.method === "GET").every((c) => /\/reports\/\w+\?/.test(c.url)));
});
await ok("qbo-client: rotated refresh token saved encrypted and preferred next time", async () => {
  assert.ok(saved && !saved.includes("r1"));
  assert.equal(C.decryptToken(saved, "key"), "r1");
  let body = "";
  await Q.openQbo({ env, store, fetchImpl: async (u, i) => ((body = i?.body ?? body), { ok: true, json: async () => ({ access_token: "a" }) }) });
  assert.match(body, /refresh_token=r1/);
});
await ok("qbo-client: report not on the allow list is refused, no call made", async () => {
  const before = calls.length;
  const q = await Q.openQbo({ env, fetchImpl: fakeFetch });
  const r = await q.report("Invoice");
  assert.equal(r.ok, false);
  assert.equal(calls.length, before + 1); // only the token refresh
});
await ok("qbo-client: missing env is not_configured and never throws", async () => {
  const q = await Q.openQbo({ env: {}, fetchImpl: fakeFetch });
  assert.deepEqual([q.ok, q.reason], [false, "not_configured"]);
});
await ok("qbo-client: source has no write verbs or non-GET accounting calls", () => {
  const src = fs.readFileSync(path.join(root, "lib/heartbeat/qbo-client.ts"), "utf8");
  assert.equal((src.match(/method:\s*"/g) ?? []).length, 2); // POST token + GET report
  assert.ok(!/method:\s*"(PUT|PATCH|DELETE)"/.test(src));
  assert.ok(!/console\./.test(src));
});

const col = (t, s) => ({ ColTitle: t, MetaData: s ? [{ Name: "StartDate", Value: s }] : [] });
const cd = (...v) => v.map((value) => ({ value }));
const pl = {
  Header: { StartPeriod: "2026-10-01", EndPeriod: "2026-11-30" },
  Columns: { Column: [col(""), col("Oct 2026", "2026-10-01"), col("Nov 2026", "2026-11-01"), col("Total")] },
  Rows: { Row: [
    { type: "Section", Header: { ColData: cd("Expenses") }, Rows: { Row: [
      { type: "Data", ColData: cd("Software Subscriptions", "100.50", "200", "300.50") },
      { type: "Data", ColData: cd("Rent", "999", "999", "1998") },
      { type: "Section", Header: { ColData: cd("SaaS tools") }, Rows: { Row: [{ type: "Data", ColData: cd("Slack", "5", "5", "10") }] }, Summary: { ColData: cd("Total SaaS tools", "5", "5", "10") } },
    ] } },
  ] },
};
await ok("mocked P&L parse: monthly software totals, no double count, rent excluded", () => {
  const r = S.buildSoftwareSpend(pl, null, S.softwareMatcher(""));
  assert.deepEqual(r.months, [{ month: "2026-10", total: 105.5 }, { month: "2026-11", total: 205 }]);
  assert.equal(r.total, 310.5);
});
await ok("mocked detail parse: top vendors, summary only", () => {
  const d = { Columns: { Column: [col("Date"), col("Name"), col("Amount")] }, Rows: { Row: [
    { type: "Section", Header: { ColData: cd("Software") }, Rows: { Row: [
      { type: "Data", ColData: cd("2026-10-02", "Figma", "50") }, { type: "Data", ColData: cd("2026-11-02", "Figma", "50") }, { type: "Data", ColData: cd("2026-11-03", "Zoom", "30") },
    ] } },
  ] } };
  assert.deepEqual(S.parseTopVendors(d, S.softwareMatcher("")), [{ vendor: "Figma", total: 100 }, { vendor: "Zoom", total: 30 }]);
});
await ok("custom HEARTBEAT_SOFTWARE_ACCOUNTS list replaces the default", () => {
  assert.equal(S.softwareMatcher("Rent").test("Rent"), true);
  assert.equal(S.softwareMatcher("Rent").test("Software"), false);
});

console.log(`${n} passed`);
