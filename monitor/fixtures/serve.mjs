// Tiny static server for the monitor self-test. Serves monitor/fixtures/plant on port 4599. Unknown paths 404.
import http from "node:http";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./plant", import.meta.url));
http
  .createServer((q, r) => {
    const f = root + (q.url === "/" ? "/index.html" : q.url.split("?")[0]);
    if (!f.includes("..") && fs.existsSync(f) && fs.statSync(f).isFile()) {
      r.setHeader("content-type", f.endsWith(".html") ? "text/html" : "text/plain");
      r.end(fs.readFileSync(f));
    } else {
      r.statusCode = 404;
      r.end("nope");
    }
  })
  .listen(4599, "127.0.0.1");
