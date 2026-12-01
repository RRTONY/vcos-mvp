/**
 * Questions for Tony Slack reminders (Darryl's Command Centre handoff, phase 6).
 * Runs every 15 min; the route works in Pacific time itself, so daylight saving
 * never shifts a reminder. Sends nothing unless QUESTION_REMINDERS_SEND=true.
 *
 * Schedule: every 15 min
 * Trigger:  Netlify Scheduled Functions → POST /api/cron/question-reminders
 */
import type { Config } from "@netlify/functions";

export default async function handler() {
  const baseUrl = (process.env.NEXT_PUBLIC_URL ?? process.env.URL ?? "").replace(/\/$/, "");
  const secret = process.env.CRON_SECRET ?? "";
  if (!baseUrl || !secret) {
    console.error("[question-reminders] Missing NEXT_PUBLIC_URL or CRON_SECRET");
    return new Response("Missing env vars", { status: 500 });
  }
  const res = await fetch(`${baseUrl}/api/cron/question-reminders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cron-secret": secret },
  });
  const data = await res.json().catch(() => ({}));
  console.log("[question-reminders]", new Date().toISOString(), JSON.stringify(data));
  return new Response(JSON.stringify(data), { status: res.status });
}

export const config: Config = {
  schedule: "*/15 * * * *",
};
