// M33: every collection the code writes must be allowed by the briefing_docs
// check constraint (schema + migrations). Run: node scripts/briefing-schema.selftest.mjs
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const jiti = createRequire(import.meta.url)("jiti")(import.meta.url, { alias: { "@": root } });
const { BRIEFING_COLLECTIONS } = jiti(path.join(root, "lib/briefing.ts"));

// The constraint as it stands after the base schema and every briefing-collections migration.
const files = ["briefing-room-schema.sql", ...readdirSync(path.join(root, "scripts")).filter((f) => /^briefing-collections.*\.sql$/.test(f)).sort()];
let allowed = [];
for (const f of files) {
  const m = readFileSync(path.join(root, "scripts", f), "utf8").match(/check\s*\(\s*collection\s+in\s*\(([^)]*)\)\s*\)/i);
  if (m) allowed = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}
for (const c of BRIEFING_COLLECTIONS) {
  assert.ok(allowed.includes(c), `collection "${c}" is written by the app but the briefing_docs check constraint rejects it`);
  console.log("ok - constraint allows", c);
}
