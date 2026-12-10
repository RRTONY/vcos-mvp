// Builds the run summary from monitor/results.json and posts it to #webmaster.
// Usage: node monitor/report.ts [--dry-run]
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ALERT_CHANNEL, ALERT_TAG } from "../lib/job-alerts.ts";
import { clean, strip } from "../lib/clean-text.ts";

type Spec = {
  title: string;
  tests: {
    results: { status: string; attachments?: { name: string; body?: string }[]; error?: { message?: string } }[];
    status: string;
  }[];
};
type Suite = { title: string; specs?: Spec[]; suites?: Suite[] };

export type SiteMonitorRecord = {
  runAt: string;
  sites: {
    site: string;
    total: number;
    ok: number;
    failed: number;
    failures: { page: string; reasons: string[] }[];
  }[];
};

export type Failure = { site: string; check: string; reasons: string[] };

function walk(suite: Suite, site: string, out: Failure[], counts: { n: number; bySite: Record<string, number> }) {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      counts.n++;
      counts.bySite[site] = (counts.bySite[site] ?? 0) + 1;
      if (t.status === "expected" || t.status === "flaky" || t.status === "skipped") continue;
      const last = t.results[t.results.length - 1];
      let reasons: string[] = [];
      const att = last?.attachments?.find((a) => a.name === "failures" && a.body);
      if (att?.body) {
        try {
          const parsed: unknown = JSON.parse(Buffer.from(att.body, "base64").toString("utf8"));
          if (Array.isArray(parsed)) reasons = parsed.filter((r): r is string => typeof r === "string");
        } catch {
          /* fall through */
        }
      }
      if (!reasons.length) reasons = [(last?.error?.message ?? "failed").split("\n")[0].slice(0, 200)];
      out.push({ site, check: spec.title, reasons });
    }
  }
  for (const child of suite.suites ?? []) walk(child, site, out, counts);
}

export function buildSummary(resultsFile: string) {
  const data = JSON.parse(fs.readFileSync(resultsFile, "utf8")) as { suites: Suite[] };
  const failures: Failure[] = [];
  const counts = { n: 0, bySite: {} as Record<string, number> };
  for (const file of data.suites) {
    for (const s of file.suites ?? []) walk(s, s.title, failures, counts);
    walk({ ...file, suites: [] }, "?", failures, counts);
  }
  const red = failures.length > 0;
  const lines: string[] = [];
  lines.push(
    red
      ? `${ALERT_TAG} :red_circle: Site monitor: ${failures.length} of ${counts.n} checks failed (twice)`
      : `:large_green_circle: Site monitor: all ${counts.n} checks passed`,
  );
  for (const f of failures) {
    lines.push(`*${clean(f.site)}* ${clean(f.check)}`);
    for (const r of f.reasons.slice(0, 5)) lines.push(`  - ${clean(r)}`);
    if (f.reasons.length > 5) lines.push(`  - ...and ${f.reasons.length - 5} more`);
  }
  // Per-site record for the /systems "Websites" section (stored in vcos_api_cache, source "site-monitor").
  const record: SiteMonitorRecord = {
    runAt: new Date().toISOString(),
    sites: Object.entries(counts.bySite).map(([site, total]) => {
      const fs_ = failures.filter((f) => f.site === site);
      return {
        site: strip(site),
        total,
        failed: fs_.length,
        ok: total - fs_.length,
        failures: fs_.slice(0, 50).map((f) => ({ page: strip(f.check), reasons: f.reasons.slice(0, 5).map((r) => strip(r)) })),
      };
    }),
  };
  return { red, text: lines.join("\n").slice(0, 38000), failures, total: counts.n, record };
}

async function post(text: string) {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) throw new Error("SLACK_BOT_TOKEN missing, summary not sent");
  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ channel: ALERT_CHANNEL, text }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(`Slack refused the summary: ${data.error ?? res.status}`);
}

// Store the run through the app's api-cache (POST /api/site-monitor -> recordSuccess). No new table.
async function store(record: SiteMonitorRecord) {
  const base = process.env.VCOS_URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("VCOS_URL or CRON_SECRET missing: run not stored for /systems");
    return;
  }
  const res = await fetch(`${base.replace(/\/$/, "")}/api/site-monitor`, {
    method: "POST",
    headers: { "x-cron-secret": secret, "Content-Type": "application/json" },
    body: JSON.stringify(record),
  });
  if (!res.ok) console.error(`Storing the run failed: HTTP ${res.status}`);
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const file = fileURLToPath(new URL("./results.json", import.meta.url));
  const { text, red, record } = buildSummary(file);
  if (dry) {
    console.log(text);
    return;
  }
  await store(record).catch((e) => console.error("store failed:", String(e)));
  await post(text);
  console.log(red ? "Posted red summary to #webmaster" : "Posted green summary to #webmaster");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  });
}
