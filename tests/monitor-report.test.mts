// Run with: npm test. Canned Playwright results.json files; nothing is posted.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSummary } from "../monitor/report.ts";
import { clean } from "../lib/clean-text.ts";

const att = (reasons: string[]) => [{ name: "failures", body: Buffer.from(JSON.stringify(reasons)).toString("base64") }];
const spec = (title: string, status: string, reasons: string[] = []) => ({
  title,
  tests: [{ status, results: [{ status: status === "unexpected" ? "failed" : "passed", attachments: status === "unexpected" ? att(reasons) : [] }] }],
});
function write(specs: ReturnType<typeof spec>[]) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mon-")), "results.json");
  fs.writeFileSync(f, JSON.stringify({ suites: [{ title: "checks.spec.ts", suites: [{ title: "example.com", specs }] }] }));
  return f;
}

test("one failing check makes the summary red and shows page and reason", () => {
  const { red, text, failures } = buildSummary(write([spec("/ @ 375px", "expected"), spec("/about @ 1280px", "unexpected", ["image not loaded: /a.png"])]));
  assert.equal(red, true);
  assert.equal(failures.length, 1);
  assert.match(text, /red_circle/);
  assert.match(text, /1 of 2 checks failed/);
  assert.match(text, /example\.com\* \/about @ 1280px/);
  assert.match(text, /image not loaded: \/a\.png/);
});

test("a flaky check (passed on retry) is not counted as a failure", () => {
  const { red, failures, text } = buildSummary(write([spec("/ @ 375px", "flaky"), spec("/ @ 1280px", "expected")]));
  assert.equal(red, false);
  assert.equal(failures.length, 0);
  assert.match(text, /all 2 checks passed/);
});

test("all passing is green with the total", () => {
  const { red, text, record } = buildSummary(write([spec("a", "expected"), spec("b", "expected"), spec("c", "expected")]));
  assert.equal(red, false);
  assert.match(text, /large_green_circle/);
  assert.match(text, /all 3 checks passed/);
  assert.equal(record.sites[0].ok, 3);
  assert.equal(record.sites[0].failed, 0);
});

test("clean() strips <!channel>, <@U1>, backticks and newlines", () => {
  const out = clean("<!channel> hi <@U123|x>\n`code` @here\u0007");
  assert.ok(!out.includes("<!channel>"));
  assert.ok(!out.includes("<@U123"));
  assert.ok(!out.includes("`"));
  assert.ok(!/[\n\u0007]/.test(out));
  assert.ok(out.includes("&lt;!channel&gt;"));
});
