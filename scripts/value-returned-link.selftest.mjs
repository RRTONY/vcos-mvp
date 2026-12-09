// Self-test for the Value Returned link, page guard and feed labels.
// Run: node scripts/value-returned-link.selftest.mjs  (npm test)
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

const Link = require(path.join(root, "components/ValueReturnedLink.tsx")).default;
const VR = require(path.join(root, "lib/value-returned.ts"));
const View = require(path.join(root, "components/value-returned/ValueReturnedView.tsx")).default;
const Nav = fs.readFileSync(path.join(root, "components/NavTabs.tsx"), "utf8");

await ok("header link: shown for admin/owner, points at /value-returned, hidden for member", () => {
  const html = h(Link, { isAdmin: true });
  assert.ok(html.includes('href="/value-returned"') && html.includes('aria-label="Value Returned"'));
  assert.ok(!html.includes("_blank"));
  assert.equal(h(Link, { isAdmin: false }), "");
});

await ok("nav tab is in the admin-only list", () => {
  const admin = Nav.slice(Nav.indexOf("const ADMIN_TABS"), Nav.indexOf("];", Nav.indexOf("const ADMIN_TABS")));
  assert.ok(admin.includes('"/value-returned"'));
  assert.ok(!Nav.slice(Nav.indexOf("const TABS"), Nav.indexOf("const ADMIN_TABS")).includes("value-returned"));
});

await ok("page blocks a member and a signed-out visitor on the server, lets admin and owner in", async () => {
  const { createSession } = require(path.join(root, "lib/auth.ts"));
  const Page = require(path.join(root, "app/value-returned/page.tsx")).default;
  for (const role of ["user", null]) {
    globalThis.__cookie = role ? await createSession("someone", role) : null;
    await assert.rejects(() => Page(), /REDIRECT:\//);
  }
  for (const role of ["admin", "owner"]) {
    globalThis.__cookie = await createSession("someone", role);
    assert.ok(await Page());
  }
});

await ok("feed labels: 23h is live, 25h is stale, no row is missing", () => {
  const now = Date.now();
  const ago = (h) => new Date(now - h * 36e5).toISOString();
  assert.equal(VR.feedState(ago(23), now), "live");
  assert.equal(VR.feedState(ago(25), now), "stale");
  assert.equal(VR.feedState(null, now), "missing");
  assert.equal(VR.makeFeed("clickup", { data: { totalTasks: 7 }, fetched_at: ago(30) }, now).state, "stale");
});

await ok("a stale feed renders 'stale' with its last numbers, never 0; a missing feed renders Not measured", () => {
  const now = Date.now();
  const row = (d, h) => ({ data: d, fetched_at: new Date(now - h * 36e5).toISOString() });
  const missing = VR.makeFeed("x", null, now);
  const data = {
    clickup: VR.makeFeed("clickup", row({ totalTasks: 41, overdue: 9, assigneeStats: {} }, 30), now),
    fireflies: missing, slack: missing, webwork: missing,
    ga4: [missing, missing, missing], searchConsole: [missing, missing, missing],
  };
  const html = h(View, { data });
  assert.ok(html.includes('data-state="stale"') && html.includes("stale (30 h old)"));
  assert.ok(html.includes(">41<") && html.includes(">9<"));
  assert.ok(!/>0<\/span> open/.test(html));
  assert.ok(html.includes("Not measured") && html.includes("not measured"));
  assert.ok(!/linkedin|twitter|\bX\b account/i.test(html));
});
console.log(n + " passed");
