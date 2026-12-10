// Self-test for the QuickBooks connect flow. Run: node scripts/qbo-connect.selftest.mjs
// Everything is mocked: no call to Intuit, no database.
import { createRequire } from "node:module";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const C = jiti(path.join(root, "lib/heartbeat/qbo-connect.ts"));
const T = jiti(path.join(root, "lib/heartbeat/token-crypto.ts"));
const { NextRequest } = createRequire(import.meta.url)("next/server");
let n = 0;
const ok = async (name, fn) => (await fn(), n++, console.log("ok -", name));

const env = { QBO_CLIENT_ID: "cid", QBO_CLIENT_SECRET: "sec", QBO_REALM_ID: "123", HEARTBEAT_TOKEN_KEY: "k", NEXT_PUBLIC_URL: "https://vcos.example/" };
const REDIRECT = "https://vcos.example/api/heartbeat/qbo/callback";
const mkStore = () => ({ saved: null, async load() { return this.saved; }, async save(b) { this.saved = b; } });
const q = (o) => new URLSearchParams(o);
const fakeFetch = (calls, body = { refresh_token: "RT-secret", access_token: "AT" }, status = 200) => async (url, init) => {
  calls.push({ url, init });
  return { ok: status === 200, status, json: async () => body };
};

await ok("connect: non-owner gets 403", () => {
  for (const role of ["admin", "user", null]) {
    const r = C.startConnect(role, env);
    assert.equal(r.ok, false); assert.equal(r.status, 403);
  }
});
await ok("connect: owner redirect has client_id, code, scope, redirect_uri, state", () => {
  const r = C.startConnect("owner", env);
  assert.ok(r.ok);
  const u = new URL(r.url);
  assert.equal(u.origin + u.pathname, "https://appcenter.intuit.com/connect/oauth2");
  assert.equal(u.searchParams.get("client_id"), "cid");
  assert.equal(u.searchParams.get("response_type"), "code");
  assert.equal(u.searchParams.get("scope"), "com.intuit.quickbooks.accounting");
  assert.equal(u.searchParams.get("redirect_uri"), REDIRECT);
  assert.equal(u.searchParams.get("state"), r.state);
});
await ok("connect route: cookie is httpOnly, Secure, Lax", async () => {
  Object.assign(process.env, env);
  const R = jiti(path.join(root, "app/api/heartbeat/qbo/connect/route.ts"));
  const res = await R.GET(new NextRequest("http://localhost/api/heartbeat/qbo/connect", { headers: { "x-role": "owner" } }));
  const c = res.headers.get("set-cookie");
  assert.match(c, /qbo_oauth_state=/); assert.match(c, /HttpOnly/i); assert.match(c, /Secure/i); assert.match(c, /SameSite=lax/i);
  const bad = await R.GET(new NextRequest("http://localhost/api/heartbeat/qbo/connect", { headers: { "x-role": "admin" } }));
  assert.equal(bad.status, 403);
});
await ok("callback: non-owner 403, nothing fetched or saved", async () => {
  const calls = [], store = mkStore();
  const r = await C.finishConnect({ role: "admin", query: q({ state: "s", code: "c", realmId: "123" }), cookieState: "s", env, fetchImpl: fakeFetch(calls), store });
  assert.equal(r.status, 403); assert.equal(calls.length, 0); assert.equal(store.saved, null);
});
await ok("callback: missing or wrong state is 400, no exchange", async () => {
  for (const [state, cookie] of [[null, "s"], ["s", null], ["a", "b"]]) {
    const calls = [], store = mkStore();
    const query = q({ code: "c", realmId: "123", ...(state ? { state } : {}) });
    const r = await C.finishConnect({ role: "owner", query, cookieState: cookie, env, fetchImpl: fakeFetch(calls), store });
    assert.equal(r.status, 400); assert.equal(r.reason, "bad_state");
    assert.equal(calls.length, 0); assert.equal(store.saved, null);
  }
});
await ok("callback: realm mismatch rejected, nothing saved", async () => {
  const calls = [], store = mkStore();
  const r = await C.finishConnect({ role: "owner", query: q({ state: "s", code: "c", realmId: "999" }), cookieState: "s", env, fetchImpl: fakeFetch(calls), store });
  assert.equal(r.ok, false); assert.equal(r.reason, "wrong_company");
  assert.equal(calls.length, 0); assert.equal(store.saved, null);
});
await ok("callback: exchange params right; token saved encrypted, not returned", async () => {
  const calls = [], store = mkStore();
  const r = await C.finishConnect({ role: "owner", query: q({ state: "s", code: "CODE1", realmId: "123" }), cookieState: "s", env, fetchImpl: fakeFetch(calls), store });
  assert.deepEqual(r, { ok: true });
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.Authorization, "Basic " + Buffer.from("cid:sec").toString("base64"));
  const b = new URLSearchParams(init.body);
  assert.equal(b.get("grant_type"), "authorization_code");
  assert.equal(b.get("code"), "CODE1");
  assert.equal(b.get("redirect_uri"), REDIRECT);
  assert.ok(store.saved); assert.ok(!store.saved.includes("RT-secret"));
  assert.equal(T.decryptToken(store.saved, "k"), "RT-secret");
  assert.ok(!JSON.stringify(r).includes("RT-secret"));
});
await ok("callback: failed exchange saves nothing", async () => {
  const calls = [], store = mkStore();
  const r = await C.finishConnect({ role: "owner", query: q({ state: "s", code: "c", realmId: "123" }), cookieState: "s", env, fetchImpl: fakeFetch(calls, {}, 400), store });
  assert.equal(r.ok, false); assert.equal(store.saved, null);
});
console.log(`\n${n} passed`);
