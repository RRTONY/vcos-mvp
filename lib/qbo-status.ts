// Status-only QuickBooks row for /systems, read from the Heartbeat cache rows. No QuickBooks call, no figures,
// no token values and no raw error text ever leave this file.
import { STALE_AFTER_MS } from "./heartbeat/freshness.ts";

export type QboLevel = "green" | "amber" | "red" | "unknown";
export interface QboStatus { status: QboLevel; detail: string }
type Row = { fetched_at: string; consecutive_failures: number; last_error: string | null } | null;
export interface QboRows { token: Row; spend: Row; summary: Row }

export const QBO_SOURCES = { token: "heartbeat:qbo:token", spend: "heartbeat:qbo:software-spend", summary: "heartbeat:qbo:summary" };

export function formatPT(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }) + " PT";
}

function shortReason(err: string | null): string {
  const e = (err ?? "").toLowerCase();
  if (/invalid_grant|401|unauthori|token|expired/.test(e)) return "login expired, reconnect QuickBooks";
  if (/429|rate/.test(e)) return "rate limited";
  return "last refresh failed";
}

export function computeQboStatus(rows: QboRows, hasEnvToken: boolean, now: number = Date.now()): QboStatus {
  const { token, spend, summary } = rows;
  if (!token && !hasEnvToken) return { status: "unknown", detail: "Not connected" };
  const synced = [spend, summary].filter((r): r is NonNullable<Row> => !!r);
  const failing = [token, ...synced].find((r) => r && (r.consecutive_failures ?? 0) > 0);
  const times = synced.map((r) => new Date(r.fetched_at).getTime()).filter((t) => !Number.isNaN(t));
  const newest = times.length ? Math.max(...times) : null;
  if (failing) return { status: "red", detail: `Sync failing: ${shortReason(failing.last_error)}` };
  if (newest === null) return { status: "amber", detail: "Connected · no sync yet" };
  const when = formatPT(new Date(newest).toISOString());
  if (now - newest > STALE_AFTER_MS) return { status: "amber", detail: `Stale · last sync ${when}` };
  return { status: "green", detail: `Connected · last sync ${when}` };
}

