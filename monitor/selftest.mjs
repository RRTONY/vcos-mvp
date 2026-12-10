// Proves the monitor catches a planted break: serves a broken local page, runs the checks, expects exactly 3 failures
// (home @ 375px, home @ 1280px, internal links). Exit 0 only if so. Posts nothing.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const server = spawn(process.execPath, [here("./fixtures/serve.mjs")], { stdio: "inherit" });
await new Promise((r) => setTimeout(r, 800));
let code = 1;
try {
  const env = { ...process.env, MONITOR_SITES: here("./fixtures/sites.json") };
  spawnSync("npx", ["playwright", "test", "--retries=1"], { env, stdio: "ignore" });
  const out = spawnSync(process.execPath, [here("./report.ts"), "--dry-run"], { env, encoding: "utf8" });
  console.log(out.stdout);
  const failed = /(\d+) of (\d+) checks failed/.exec(out.stdout);
  const n = failed ? Number(failed[1]) : 0;
  const reasons = ["missing.png", "boom", "/gone"].every((x) => out.stdout.includes(x));
  if (n === 3 && reasons) {
    console.log("SELFTEST PASS: planted break caught, 3 failures with reasons");
    code = 0;
  } else {
    console.log(`SELFTEST FAIL: expected 3 failures with reasons, got ${n}`);
  }
} finally {
  server.kill();
}
process.exit(code);
