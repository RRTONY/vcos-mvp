// Run with: npm test (node's built-in runner; Slack is mocked, nothing is posted).
import test from "node:test";
import assert from "node:assert/strict";
import {
  notifyFailure,
  failureMessage,
  runJob,
  ALERT_CHANNEL,
} from "../lib/job-alerts.ts";

type Call = { url: string; body: { channel: string; text: string } };
const realFetch = globalThis.fetch;

function mockFetch(impl: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: { body: string }) => {
    const call = { url: String(url), body: JSON.parse(init.body) };
    calls.push(call);
    return impl(call);
  }) as unknown as typeof fetch;
  return calls;
}

test.beforeEach(() => {
  process.env.SLACK_BOT_TOKEN = "xoxb-test-token";
});
test.afterEach(() => {
  globalThis.fetch = realFetch;
});

test("notifyFailure posts to #webmaster tagging Chit with job, error and context", async () => {
  const calls = mockFetch(() => Response.json({ ok: true }));
  await notifyFailure("morning-brief", new Error("boom"), { status: 502 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://slack.com/api/chat.postMessage");
  assert.equal(calls[0].body.channel, ALERT_CHANNEL);
  assert.equal(ALERT_CHANNEL, "C08BWDAL1MX");
  assert.ok(calls[0].body.text.startsWith("<@U0ARFNDRMDJ>"));
  assert.match(calls[0].body.text, /morning-brief/);
  assert.match(calls[0].body.text, /Error: boom/);
  assert.match(calls[0].body.text, /status=502/);
  assert.ok(!calls[0].body.text.includes("xoxb-test-token"));
});

test("notifyFailure never throws when Slack rejects, errors or is unreachable", async () => {
  mockFetch(() => Response.json({ ok: false, error: "not_in_channel" }));
  await notifyFailure("job", "x");
  mockFetch(() => new Response("down", { status: 500 }));
  await notifyFailure("job", "x");
  globalThis.fetch = (async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
  await notifyFailure("job", "x");
  delete process.env.SLACK_BOT_TOKEN;
  await notifyFailure("job", "x");
});

test("runJob: a forced failure alerts Slack and the job still returns a response", async () => {
  const calls = mockFetch(() => Response.json({ ok: true }));
  const res = await runJob("daily-report", async () => {
    throw new Error("forced failure");
  });
  assert.equal(res.status, 500);
  const alert = calls.find((c) => c.body.channel === ALERT_CHANNEL);
  assert.ok(alert);
  assert.match(alert.body.text, /daily-report/);
  assert.match(alert.body.text, /forced failure/);
});

test("runJob: an HTTP 502 from the route alerts; a Slack error does not crash the job", async () => {
  mockFetch(() => {
    throw new Error("slack exploded");
  });
  const res = await runJob("cron-refresh", async () => new Response("{}", { status: 502 }));
  assert.equal(res.status, 502);
});

test("runJob: success sends no alert", async () => {
  const calls = mockFetch(() => Response.json({ ok: true }));
  const res = await runJob("cron-refresh", async () => new Response("{}", { status: 200 }));
  assert.equal(res.status, 200);
  assert.equal(calls.filter((c) => c.url.includes("chat.postMessage")).length, 0);
});

test("failureMessage format", () => {
  assert.equal(
    failureMessage("j", "e"),
    "<@U0ARFNDRMDJ> VCoS job failed: j\nError: e",
  );
});
