// Self-test for components/ValueReturnedLink.tsx. Run: node scripts/value-returned-link.selftest.mjs
import { createRequire } from "node:module";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, { alias: { "@": root } });
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { VALUE_RETURNED_URL } = jiti(path.join(root, "lib/constants.ts"));
// Compile the .tsx with TypeScript (classic JSX -> React.createElement), then load it.
const ts = require("typescript");
const fs = require("node:fs");
const src = fs.readFileSync(path.join(root, "components/ValueReturnedLink.tsx"), "utf8");
const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
const mod = { exports: {} };
const req = (id) => (id === "@/lib/constants" ? { VALUE_RETURNED_URL } : require(id));
new Function("require", "module", "exports", "React", out)(req, mod, mod.exports, React);
const Link = mod.exports.default;

const html = renderToStaticMarkup(React.createElement(Link, { isAdmin: true }));
assert.ok(html.includes(`href="${VALUE_RETURNED_URL}"`), "admin sees link with url");
assert.ok(html.includes('target="_blank"') && html.includes('rel="noopener noreferrer"'));
assert.ok(html.includes("Value Returned") && html.includes('aria-label="Value Returned"'));
console.log("ok - shown for admin/owner");
assert.equal(renderToStaticMarkup(React.createElement(Link, { isAdmin: false })), "");
console.log("ok - hidden for member");
