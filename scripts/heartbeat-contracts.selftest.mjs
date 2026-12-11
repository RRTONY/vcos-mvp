// Self-test for Heartbeat unsigned contracts (not-connected state). Run: node scripts/heartbeat-contracts.selftest.mjs
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
import Module from "node:module";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
process.env.AUTH_SECRET = "selftest-secret";

// Tiny TS/TSX loader: "@/" alias, CSS ignored, Next server modules stubbed.
const stubs = {
  "next/headers": { cookies: () => ({ get: () => (globalThis.__cookie ? { value: globalThis.__cookie } : undefined) }) },
  "next/navigation": { redirect: (to) => { throw new Error("REDIRECT:" + to); } },
  "next/link": { __esModule: true, default: (p) => require("react").createElement("a", { href: p.href, ...p }, p.children) },
  "@/lib/supabase": { getSupabase: () => globalThis.__sb() },
  "@/lib/api-cache": { getCached: async () => null },
};
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, ...rest) {
  if (stubs[req]) return req;
  if (req.startsWith("@/")) {
    const base = path.join(root, req.slice(2));
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) return base + ext;
  }
  return origResolve.call(this, req, ...rest);
};
const origLoad = Module._load;
Module._load = function (req, ...rest) {
  if (stubs[req]) return stubs[req];
  if (req.endsWith(".css")) return {};
  return origLoad.call(this, req, ...rest);
};
for (const ext of [".ts", ".tsx"]) {
  require.extensions[ext] = (m, file) => {
    const out = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    m._compile(out, file);
  };
}
const React = require("react");
globalThis.React = React;
const { renderToStaticMarkup } = require("react-dom/server");
const h = (C, props) => renderToStaticMarkup(React.createElement(C, props));
let n = 0;
const ok = async (name, fn) => (await fn(), n++, console.log("ok -", name));

const C = require(path.join(root, "lib/heartbeat/contracts.ts"));
const View = require(path.join(root, "components/heartbeat/UnsignedContracts.tsx")).default;

delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SERVICE_KEY;
await ok("unsigned contracts: not connected, no fake rows", async () => {
  const state = await C.readContracts();
  assert.equal(state.connected, false);
  assert.deepEqual(state.rows, []);
  const html = h(View, { state });
  assert.ok(html.includes("Not connected") && html.includes("Unsigned contracts"));
  assert.ok(!html.includes("<li"));
});
const mk = (res, calls = []) => () => {
  const q = { from: (t) => (calls.push(["from", t]), q), select: () => q, eq: (...a) => (calls.push(["eq", ...a]), q),
    order: (...a) => (calls.push(["order", ...a]), q), limit: (x) => (calls.push(["limit", x]), Promise.resolve(res)) };
  return q;
};
process.env.SUPABASE_URL = "http://x"; process.env.SUPABASE_SERVICE_KEY = "k";
await ok("connected: rows mapped, query shape", async () => {
  const calls = [];
  globalThis.__sb = mk({ data: [{ id: "1", title: "MSA", counterparty: "Acme", sent_at: "2026-12-01T10:00:00Z", created_at: null }], error: null }, calls);
  const state = await C.readContracts();
  assert.equal(state.connected, true);
  assert.equal(state.rows[0].name, "MSA");
  assert.deepEqual(calls.find((c) => c[0] === "eq"), ["eq", "status", "unsigned"]);
  assert.deepEqual(calls.find((c) => c[0] === "limit"), ["limit", 50]);
  assert.ok(h(View, { state }).includes("MSA"));
});
await ok("connected and empty: empty-state text", async () => {
  globalThis.__sb = mk({ data: [], error: null });
  const state = await C.readContracts();
  assert.equal(state.connected, true);
  const html = h(View, { state });
  assert.ok(html.includes("No unsigned contracts right now.") && !html.includes("Not connected"));
});
await ok("query error falls back to not connected", async () => {
  globalThis.__sb = mk({ data: null, error: { message: "boom" } });
  assert.equal((await C.readContracts()).connected, false);
});
console.log(n + " passed");
