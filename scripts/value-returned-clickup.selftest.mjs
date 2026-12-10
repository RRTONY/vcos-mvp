// Self-test for the Value Returned ClickUp job: counting with a mocked ClickUp.
// Run: node scripts/value-returned-clickup.selftest.mjs  (part of npm test)
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import Module from "node:module";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, ...rest) {
  if (req.startsWith("@/")) {
    const base = path.join(root, req.slice(2));
    for (const ext of ["", ".ts", "/index.ts"]) if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) return base + ext;
  }
  return origResolve.call(this, req, ...rest);
};
require.extensions[".ts"] = (m, file) =>
  m._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, file);
const J = require(path.join(root, "lib/value-returned-clickup.ts"));
const C = require(path.join(root, "lib/constants.ts"));
let n = 0;
const ok = async (name, fn) => (await fn(), n++, console.log("ok -", name));
const DAY = 864e5;
const NOW = Date.UTC(2026, 11, 10, 12);
const task = (status, owners, extra = {}) => ({ status: { status }, assignees: owners.map((username) => ({ username })), ...extra });

await ok("countRecords: by status (case-insensitive) and by owner; no assignee = Unassigned; multi-assignee counts for each", () => {
  const r = J.countRecords({ id: "1", name: "CLIENTS" }, [
    task("Active", ["Rob"]), task("active", ["Rob", "Alex"]), task("Lost", []), { assignees: [] },
  ]);
  assert.equal(r.total, 4);
  assert.deepEqual(r.byStatus, { active: 2, lost: 1, "no status": 1 });
  assert.deepEqual(r.byOwner, { Rob: 2, Alex: 1, Unassigned: 2 });
});

await ok("countClosed: 7 and 30 day windows, owner from the personal list, older/future/undated ignored", () => {
  const tonyList = C.CLICKUP_PERSONAL_TASK_LISTS.find((l) => l.owner === "Tony").id;
  const robList = C.CLICKUP_PERSONAL_TASK_LISTS.find((l) => l.owner === "Rob Holmes").id;
  const done = (days, list) => ({ date_done: String(NOW - days * DAY), list: { id: list } });
  const r = J.countClosed([done(1, tonyList), done(6.9, tonyList), done(8, tonyList), done(29, robList), done(31, robList), done(-1, robList), { list: { id: robList } }], NOW);
  assert.equal(r.last7, 2);
  assert.equal(r.last30, 4);
  assert.deepEqual(r.byOwner, { Tony: { last7: 2, last30: 3 }, "Rob Holmes": { last7: 0, last30: 1 } });
});

await ok("build: reads three pipeline lists + closed tasks, GET only, auth header, paginates, returns counts", async () => {
  const calls = [];
  const tonyList = C.CLICKUP_PERSONAL_TASK_LISTS[0].id;
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization });
    const u = new URL(url);
    const page = Number(u.searchParams.get("page"));
    let tasks = [], last = true;
    if (u.pathname.includes("/list/901114417741/")) tasks = [task("active", ["Rob"]), task("lost", ["Rob"])];
    else if (u.pathname.includes("/list/901114417779/")) { tasks = page === 0 ? [task("to do", [])] : [task("complete", ["Josh"])]; last = page === 1; }
    else if (u.pathname.includes("/list/901115385414/")) tasks = [];
    else if (u.pathname.includes("/team/")) tasks = [{ date_done: String(NOW - DAY), list: { id: tonyList } }, { date_done: String(NOW - 20 * DAY), list: { id: tonyList } }];
    return { ok: true, status: 200, headers: new Headers(), json: async () => ({ tasks, last_page: last }) };
  };
  const r = await J.buildValueReturnedClickUp({ apiKey: "k", now: NOW, fetchImpl, sleep: async () => {} });
  assert.ok(calls.every((c) => c.method === "GET" && c.auth === "k"), "read-only");
  assert.deepEqual(r.lists.map((l) => [l.name, l.total]), [["CLIENTS", 2], ["RELATIONSHIPS", 2], ["AGREEMENTS STATUS", 0]]);
  assert.deepEqual(r.lists[1].byStatus, { "to do": 1, complete: 1 });
  assert.equal(r.closed.last7, 1);
  assert.equal(r.closed.last30, 2);
  assert.equal(r.requests, calls.length);
  assert.ok(calls.some((c) => c.url.includes("date_done_gt=")));
  assert.ok(calls.filter((c) => c.url.includes("/list/")).every((c) => c.url.includes("include_timl=true") && c.url.includes("subtasks=true")), "list reads use include_timl=true");
});

await ok("build: stays under the per-minute cap (waits) and retries a 429 using Retry-After", async () => {
  let t = 0; const waits = [];
  const realNow = Date.now; Date.now = () => t;
  try {
    let first = true, total = 0;
    const fetchImpl = async () => {
      total++;
      if (first) { first = false; return { ok: false, status: 429, headers: new Headers({ "Retry-After": "2" }), json: async () => ({}) }; }
      return { ok: true, status: 200, headers: new Headers(), json: async () => ({ tasks: [], last_page: true }) };
    };
    const sleep = async (ms) => { waits.push(ms); t += ms; };
    await J.buildValueReturnedClickUp({ apiKey: "k", now: NOW, fetchImpl, sleep, perMinute: 2 });
    assert.ok(waits.includes(2000), "honours Retry-After");
    assert.ok(waits.some((w) => w > 2000), "throttle waited for the minute window");
    assert.equal(total, 5);
  } finally { Date.now = realNow; }
});

await ok("build: a ClickUp error fails the job (nothing half-written)", async () => {
  const fetchImpl = async () => ({ ok: false, status: 500, headers: new Headers(), json: async () => ({}) });
  await assert.rejects(() => J.buildValueReturnedClickUp({ apiKey: "k", now: NOW, fetchImpl, sleep: async () => {} }), /ClickUp 500/);
});
console.log(n + " passed");
