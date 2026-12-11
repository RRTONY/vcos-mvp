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

await ok("unsigned contracts: not connected, no fake rows", async () => {
  const state = await C.readContracts();
  assert.equal(state.connected, false);
  assert.deepEqual(state.rows, []);
  const html = h(View, { state });
  assert.ok(html.includes("Not connected") && html.includes("Unsigned contracts"));
  assert.ok(!html.includes("<li"));
});
console.log(n + " passed");
