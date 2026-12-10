import test from "node:test";
import assert from "node:assert/strict";
import { computeQboStatus } from "../lib/qbo-status.ts";

const NOW = Date.parse("2026-12-11T20:00:00Z");
const row = (hoursAgo: number, fails = 0, err: string | null = null) => ({
  fetched_at: new Date(NOW - hoursAgo * 3600e3).toISOString(), consecutive_failures: fails, last_error: err,
});
const token = row(100);

test("green when token and fresh sync", () => {
  const r = computeQboStatus({ token, spend: row(2), summary: row(1) }, false, NOW);
  assert.equal(r.status, "green");
  assert.match(r.detail, /^Connected · last sync .* PT$/);
});
test("amber when sync over 24h", () => {
  const r = computeQboStatus({ token, spend: row(30), summary: row(26) }, false, NOW);
  assert.equal(r.status, "amber");
  assert.match(r.detail, /^Stale · last sync/);
});
test("red on errors, no raw error text", () => {
  const r = computeQboStatus({ token, spend: row(2), summary: row(1, 3, "invalid_grant: secret-abc") }, false, NOW);
  assert.equal(r.status, "red");
  assert.match(r.detail, /^Sync failing: /);
  assert.ok(!r.detail.includes("secret-abc"));
});
test("unknown when no token and no env token", () => {
  assert.deepEqual(computeQboStatus({ token: null, spend: null, summary: null }, false, NOW), { status: "unknown", detail: "Not connected" });
});
test("env token alone counts as connected", () => {
  assert.equal(computeQboStatus({ token: null, spend: row(1), summary: row(1) }, true, NOW).status, "green");
});
