import test from "node:test";
import assert from "node:assert/strict";
import { parseHeartbeatTab } from "../lib/heartbeat/tabs.ts";

test("known tab is used", () => assert.equal(parseHeartbeatTab("finance"), "finance"));
test("missing or unknown falls back to overview", () => {
  assert.equal(parseHeartbeatTab(null), "overview");
  assert.equal(parseHeartbeatTab("nope"), "overview");
});
test("qbo=connected opens finance unless a valid tab is given", () => {
  assert.equal(parseHeartbeatTab(null, "connected"), "finance");
  assert.equal(parseHeartbeatTab("evidence", "connected"), "evidence");
  assert.equal(parseHeartbeatTab(null, "error"), "finance");
  assert.equal(parseHeartbeatTab(null, "other"), "overview");
  assert.equal(parseHeartbeatTab("sales"), "sales");
});
