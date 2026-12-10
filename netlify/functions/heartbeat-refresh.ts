/**
 * Heartbeat finance refresh - every 6 hours. Calls /api/heartbeat/refresh, which
 * reads QuickBooks (read only) and stores summaries in vcos_api_cache.
 */
import type { Config } from "@netlify/functions";

export default async () => {
  const base = process.env.NEXT_PUBLIC_URL ?? process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("[heartbeat-refresh] Missing NEXT_PUBLIC_URL or CRON_SECRET env vars");
    return new Response("Missing env vars", { status: 500 });
  }
  const res = await fetch(`${base}/api/heartbeat/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": secret },
  });
  console.log("[heartbeat-refresh]", new Date().toISOString(), res.status);
  return new Response(JSON.stringify({ ok: res.ok }), { status: 200 });
};

export const config: Config = {
  schedule: "0 */6 * * *",
};
