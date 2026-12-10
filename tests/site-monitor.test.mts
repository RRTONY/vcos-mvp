// Run with: npm test. Covers the cron secret compare, the run validation and the Slack text cleaner.
import test from "node:test";
import assert from "node:assert/strict";
import { secretsMatch } from "../lib/cron-auth.ts";
import { parseSiteMonitorRecord, MAX_BODY_BYTES } from "../lib/site-monitor-record.ts";
import { clean } from "../lib/clean-text.ts";
import { buildSummary } from "../monitor/report.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

test("secretsMatch: right, wrong, unset", () => {
  assert.equal(secretsMatch("s3cret", "s3cret"), true);
  assert.equal(secretsMatch("wrong", "s3cret"), false);
  assert.equal(secretsMatch("s3cret-longer", "s3cret"), false);
  assert.equal(secretsMatch(null, "s3cret"), false);
  assert.equal(secretsMatch("", ""), false); // unset secret fails closed
  assert.equal(secretsMatch("anything", undefined), false);
  assert.equal(secretsMatch(undefined, undefined), false);
});

const good = {
  runAt: "2026-12-09T10:00:00.000Z",
  sites: [{ site: "a.com", total: 3, ok: 2, failed: 1, failures: [{ page: "/x @ 375px", reasons: ["HTTP 500"] }] }],
};

test("parse: valid run is kept", () => {
  assert.deepEqual(parseSiteMonitorRecord(good), good);
});

test("parse: bad runAt, bad shape, too many sites are rejected", () => {
  assert.equal(parseSiteMonitorRecord({ ...good, runAt: "not a date" }), null);
  assert.equal(parseSiteMonitorRecord({ ...good, runAt: 5 }), null);
  assert.equal(parseSiteMonitorRecord(null), null);
  assert.equal(parseSiteMonitorRecord({ runAt: good.runAt, sites: "x" }), null);
  assert.equal(parseSiteMonitorRecord({ ...good, sites: Array(21).fill(good.sites[0]) }), null);
  assert.equal(parseSiteMonitorRecord({ ...good, sites: [{ ...good.sites[0], total: -1 }] }), null);
  assert.equal(parseSiteMonitorRecord({ ...good, sites: [{ ...good.sites[0], failures: [{ page: "p", reasons: [1] }] }] }), null);
});

test("parse: extra fields dropped, arrays and strings capped", () => {
  const long = "x".repeat(500);
  const r = parseSiteMonitorRecord({
    runAt: good.runAt,
    evil: "<script>",
    sites: [
      {
        ...good.sites[0],
        extra: 1,
        failures: Array.from({ length: 60 }, () => ({ page: long, reasons: Array(9).fill(long), junk: true })),
      },
    ],
  })!;
  assert.deepEqual(Object.keys(r).sort(), ["runAt", "sites"]);
  assert.deepEqual(Object.keys(r.sites[0]).sort(), ["failed", "failures", "ok", "site", "total"]);
  assert.equal(r.sites[0].failures.length, 50);
  assert.equal(r.sites[0].failures[0].reasons.length, 5);
  assert.ok(r.sites[0].failures[0].page.length <= 220);
  assert.ok(r.sites[0].failures[0].reasons[0].length <= 220);
  assert.deepEqual(Object.keys(r.sites[0].failures[0]).sort(), ["page", "reasons"]);
});

test("body cap is about 64 KB", () => {
  assert.equal(MAX_BODY_BYTES, 65536);
});

test("clean: channel and user mentions come out harmless", () => {
  const out = clean("<!channel>\n<@U1>");
  assert.ok(!out.includes("<") && !out.includes(">") && !out.includes("\n"));
  assert.equal(out, "&lt;!channel&gt; &lt;@​U1&gt;");
  assert.ok(!/@U1/.test(out));
});

test("clean: control chars, backticks, & escaped, length capped, idempotent", () => {
  assert.equal(clean("a\u0000b\r\nc`d`"), "a b c'd'");
  assert.equal(clean("a & b"), "a &amp; b");
  assert.equal(clean(clean("a & <b>")), "a &amp; &lt;b&gt;");
  const c = clean("y".repeat(1000), 220);
  assert.equal(c.length, 220);
  assert.ok(c.endsWith("…"));
});

test("buildSummary: page-derived text is cleaned in the Slack text", () => {
  const evil = "<!channel> `x` @here";
  const results = {
    suites: [
      {
        title: "f.spec.ts",
        suites: [
          {
            title: "evil.com",
            specs: [
              {
                title: "/p <@U1>",
                tests: [
                  {
                    status: "unexpected",
                    results: [
                      {
                        status: "failed",
                        attachments: [{ name: "failures", body: Buffer.from(JSON.stringify([evil])).toString("base64") }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mon-")), "results.json");
  fs.writeFileSync(f, JSON.stringify(results));
  const { text, record } = buildSummary(f);
  assert.ok(!text.includes("<!channel>"));
  assert.ok(!text.includes("<@U1>"));
  assert.ok(!text.includes("`"));
  assert.ok(text.includes("&lt;!channel&gt;"));
  assert.equal(record.sites[0].site, "evil.com");
});

// ---- route logic: auth, body check, store, stale ----
import { handleGet, handlePost, isStale } from "../lib/site-monitor-handlers.ts";
import { resolveManual, MANUAL_DEFAULTS } from "../lib/manual-systems.ts";

const goodRun = { runAt: "2026-12-09T10:00:00.000Z", sites: [{ site: "a.com", total: 2, ok: 2, failed: 0, failures: [] }] };
const mkReq = (secret: string | null, body: string, extra: Record<string, string> = {}) => ({
  headers: { get: (n: string) => (n === "x-cron-secret" ? secret : (extra[n] ?? null)) },
  text: async () => body,
});

const ownerReq = { headers: { get: (n: string) => (n === "x-role" ? "owner" : null) } };

test("GET: 401 with no secret or session, 403 for a non-manager role, 200 for cron secret, owner, admin", async () => {
  const row = async () => ({ data: goodRun, fetched_at: "2026-12-09T10:00:00.000Z" });
  process.env.CRON_SECRET = "right";
  const h = (m: Record<string, string>) => ({ headers: { get: (n: string) => m[n] ?? null } });
  assert.equal((await handleGet(row, h({}))).status, 401);
  assert.equal((await handleGet(row, h({ "x-cron-secret": "wrong" }))).status, 401);
  assert.equal((await handleGet(row, h({ "x-role": "member" }))).status, 403);
  assert.equal((await handleGet(row, h({ "x-cron-secret": "right" }))).status, 200);
  assert.equal((await handleGet(row, h({ "x-role": "owner" }))).status, 200);
  assert.equal((await handleGet(row, h({ "x-role": "admin" }))).status, 200);
  delete process.env.CRON_SECRET;
  assert.equal((await handleGet(row, h({}))).status, 401);
});

test("POST: 401 with no secret, a wrong secret, or CRON_SECRET unset; nothing is stored", async () => {
  const saved: unknown[] = [];
  const save = async (_s: string, r: unknown) => void saved.push(r);
  process.env.CRON_SECRET = "right";
  assert.equal((await handlePost(mkReq(null, JSON.stringify(goodRun)), save)).status, 401);
  assert.equal((await handlePost(mkReq("wrong", JSON.stringify(goodRun)), save)).status, 401);
  delete process.env.CRON_SECRET;
  assert.equal((await handlePost(mkReq("anything", JSON.stringify(goodRun)), save)).status, 401);
  assert.equal((await handlePost(mkReq(null, JSON.stringify(goodRun)), save)).status, 401);
  assert.equal(saved.length, 0);
});

test("POST: 400 for a bad or oversized body", async () => {
  process.env.CRON_SECRET = "right";
  const save = async () => assert.fail("must not store");
  assert.equal((await handlePost(mkReq("right", "not json"), save)).status, 400);
  assert.equal((await handlePost(mkReq("right", JSON.stringify({ runAt: "nope", sites: [] })), save)).status, 400);
  assert.equal((await handlePost(mkReq("right", "x".repeat(MAX_BODY_BYTES + 1)), save)).status, 400);
  assert.equal((await handlePost(mkReq("right", "{}", { "content-length": String(MAX_BODY_BYTES + 1) }), save)).status, 400);
});

test("POST: a valid body is stored once, under source site-monitor", async () => {
  process.env.CRON_SECRET = "right";
  const calls: [string, unknown][] = [];
  const r = await handlePost(mkReq("right", JSON.stringify(goodRun)), async (s, rec) => void calls.push([s, rec]));
  assert.equal(r.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "site-monitor");
  assert.equal((calls[0][1] as { runAt: string }).runAt, goodRun.runAt);
  delete process.env.CRON_SECRET;
});

test("GET: stale at 27h, fresh at 25h, fallback to fetched_at, null run is stale", async () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const h = (n: number) => new Date(now - n * 3600_000).toISOString();
  const at = async (runAt: string | undefined, fetched: string) =>
    ((await handleGet(async () => ({ data: runAt ? { runAt } : {}, fetched_at: fetched }), ownerReq, now)).body as { stale: boolean }).stale;
  assert.equal(await at(h(25), h(0)), false);
  assert.equal(await at(h(27), h(0)), true);
  assert.equal(await at(undefined, h(25)), false); // no runAt: uses fetched_at
  assert.equal(await at(undefined, h(27)), true);
  assert.deepEqual((await handleGet(async () => null, ownerReq, now)).body, { run: null, stale: true });
  assert.equal(isStale("garbage", h(1), now), false);
});

test("systems: Gmail and QuickBooks default to unknown / Not connected; others stay green; a stored row wins", () => {
  for (const k of ["Gmail", "QuickBooks"]) {
    assert.deepEqual(resolveManual(k, undefined), { status: "unknown", detail: "Not connected" });
  }
  for (const k of Object.keys(MANUAL_DEFAULTS).filter((k) => k !== "Gmail" && k !== "QuickBooks")) {
    assert.deepEqual(resolveManual(k, null), { status: "green", detail: "Operational" });
  }
  assert.deepEqual(resolveManual("Gmail", { status: "green", detail: "Checked by hand" }), { status: "green", detail: "Checked by hand" });
});
