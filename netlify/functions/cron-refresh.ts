/**
 * Daily cache refresh - runs at 7 AM Pacific, all year (PDT and PST).
 * Fetches live data from all 4 external APIs and stores in Supabase cache
 * so the dashboard is populated before anyone opens it each morning.
 *
 * Schedule: 7 AM Pacific daily (Mon–Sun)
 * Trigger:  Netlify Scheduled Functions
 */
import type { Config } from "@netlify/functions";
import { isPacificHour } from "../../lib/pacific-time";
import { runJob } from "../../lib/job-alerts";

const SOURCES = [
  "clickup-tasks",
  "slack-stats",
  "slack-messages",
  "webwork",
  "fireflies-meetings",
  "systems-status",
  // Value Returned page: read-only ClickUp pipeline counts.
  "value-returned-clickup",
  // Search Console data moves once a day (Digital Estate band, lib/search-console.ts).
  "search-console?site=ramprate",
  "search-console?site=tonygreenberg",
  "search-console?site=clarisseartist",
] as const;

export default async () => {
  if (!isPacificHour(7)) {
    return new Response("Not 7 AM Pacific, skipping.", { status: 200 });
  }
  return runJob("cron-refresh", async () => {
  const base = process.env.NEXT_PUBLIC_URL ?? process.env.URL;
  const secret = process.env.CRON_SECRET;

  if (!base || !secret) {
    console.error(
      "[cron-refresh] Missing NEXT_PUBLIC_URL or CRON_SECRET env vars",
    );
    return new Response("Missing env vars", { status: 500 });
  }

  const headers = {
    "Content-Type": "application/json",
    "x-cron-secret": secret,
  };

  const results = await Promise.allSettled(
    SOURCES.map((src) =>
      fetch(`${base}/api/${src}`, { method: "POST", headers }),
    ),
  );

  const failed = results.filter(
    (r) => r.status === "rejected" || r.value.status >= 400,
  ).length;
  const log = results.map((r, i) => {
    const name = SOURCES[i];
    if (r.status === "fulfilled") return `${name}: ${r.value.status}`;
    return `${name}: ERROR - ${r.reason}`;
  });

  console.log("[cron-refresh]", new Date().toISOString(), log.join(" | "));
  return new Response(JSON.stringify({ ok: failed === 0, failed, log }), {
    status: failed === 0 ? 200 : 502,
  });
  });
};

export const config: Config = {
  // 14:00 UTC = 7 AM PDT, 15:00 UTC = 7 AM PST; the handler skips the one that
  // is not 7 AM Pacific, so no manual change at daylight saving.
  // Runs once daily so the dashboard is populated before the day starts.
  // A failed refresh is no longer a "blank dashboard" risk - getCachedSWR
  // (lib/api-cache.ts) serves stale-but-present data for up to 7 days.
  schedule: "0 14,15 * * *",
};
