// Self-test for lib/task-counting.ts. Run: node scripts/task-counting.selftest.mjs (part of npm test)
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
require.extensions[".ts"] = (m, file) =>
  m._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, file);
const T = require(path.join(root, "lib/task-counting.ts"));
let n = 0;
const ok = (name, fn) => (fn(), n++, console.log("ok -", name));
// 2026-12-11 12:00 PT (PST = UTC-8)
const NOW = Date.UTC(2026, 11, 11, 20, 0);
const pt = (h, m = 0, d = 11) => String(Date.UTC(2026, 11, d, h + 8, m));

ok("start of today is 00:00 PT", () => assert.equal(T.startOfTodayPT(NOW), Date.UTC(2026, 11, 11, 8, 0)));
ok("due today 11pm PT is not overdue", () => assert.equal(T.isOverdueDue(pt(23), NOW), false));
ok("due today midnight PT is not overdue", () => assert.equal(T.isOverdueDue(pt(0), NOW), false));
ok("due yesterday 23:59 PT is overdue", () => assert.equal(T.isOverdueDue(pt(23, 59, 10), NOW), true));
ok("no due date is never overdue", () => assert.equal(T.isOverdueDue(undefined, NOW), false));
ok("late evening PT (UTC already next day) still uses the PT day", () => {
  const late = Date.UTC(2026, 11, 12, 6, 0); // 22:00 PT on the 11th
  assert.equal(T.isOverdueDue(pt(9), late), false);
  assert.equal(T.isOverdueDue(pt(23, 59, 10), late), true);
});
const rec = (list, name) => ({ list: { id: list }, custom_fields: [{ name, value: "x" }] });
ok("record in Josh/Tony/Rob lists is excluded", () => {
  assert.equal(T.isRecordTask(rec("901114764205", "Delivery Owner")), true);
  assert.equal(T.isRecordTask(rec("901115441187", "Relationship Owner")), true);
  assert.equal(T.isRecordTask(rec("901115370773", "Other Agreement Status")), true);
});
ok("plain task and empty-field task are not records", () => {
  assert.equal(T.isRecordTask({ list: { id: "901114764205" }, custom_fields: [] }), false);
  assert.equal(T.isRecordTask({ list: { id: "901114764205" } }), false);
  assert.equal(T.isRecordTask({ list: { id: "901114764205" }, custom_fields: [{ name: "Delivery Owner", value: null }] }), false);
});
ok("same field in another personal list is not excluded", () => assert.equal(T.isRecordTask(rec("901115370770", "NDA")), false));
ok("DST: spring forward 2027-03-14 (PST 00:00 = 08:00Z, day is 23h)", () => {
  const start = Date.UTC(2027, 2, 14, 8, 0);
  for (const t of [Date.UTC(2027, 2, 14, 8, 0), Date.UTC(2027, 2, 14, 9, 59), Date.UTC(2027, 2, 14, 10, 0), Date.UTC(2027, 2, 14, 19, 0), Date.UTC(2027, 2, 15, 6, 59)])
    assert.equal(T.startOfTodayPT(t), start);
  assert.equal(T.startOfTodayPT(Date.UTC(2027, 2, 15, 7, 0)), Date.UTC(2027, 2, 15, 7, 0)); // Mar 15 is PDT
  assert.equal(T.startOfTodayPT(Date.UTC(2027, 2, 14, 7, 59)), Date.UTC(2027, 2, 13, 8, 0));
});
ok("DST: fall back 2026-11-01 (PDT 00:00 = 07:00Z, day is 25h)", () => {
  const start = Date.UTC(2026, 10, 1, 7, 0);
  for (const t of [Date.UTC(2026, 10, 1, 7, 0), Date.UTC(2026, 10, 1, 8, 30), Date.UTC(2026, 10, 1, 9, 30), Date.UTC(2026, 10, 1, 15, 0), Date.UTC(2026, 10, 2, 7, 59)])
    assert.equal(T.startOfTodayPT(t), start);
  assert.equal(T.startOfTodayPT(Date.UTC(2026, 10, 2, 8, 0)), Date.UTC(2026, 10, 2, 8, 0)); // Nov 2 is PST
  assert.equal(T.startOfTodayPT(Date.UTC(2026, 10, 1, 6, 59)), Date.UTC(2026, 9, 31, 7, 0));
});
console.log(n + " passed");
