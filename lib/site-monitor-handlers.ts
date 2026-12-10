// Logic of /api/site-monitor, with the cache injected so it can be unit tested without Next or Supabase.
import { isCronAuthorized } from "./cron-auth.ts";
import { MAX_BODY_BYTES, parseSiteMonitorRecord, type SiteMonitorRecord } from "./site-monitor-record.ts";

export const SITE_MONITOR_SOURCE = "site-monitor";
export const STALE_AFTER_MS = 26 * 60 * 60 * 1000;

type Row = { data: unknown; fetched_at: string } | null;
export type Reply = { status: number; body: unknown };

/** Stale when the last run is over 26h old. Uses the run's own runAt, falls back to the cache row's fetched_at. */
export function isStale(runAt: string | undefined, fetchedAt: string, now = Date.now()): boolean {
  const t = Date.parse(runAt ?? "");
  const at = Number.isFinite(t) ? t : Date.parse(fetchedAt);
  return !(now - at <= STALE_AFTER_MS);
}

type HeaderReq = { headers: { get(n: string): string | null } };

// GET needs the cron secret, or an owner/admin session (middleware sets x-role from the verified cookie and strips client copies).
export async function handleGet(getCached: (source: string) => Promise<Row>, req: HeaderReq, now = Date.now()): Promise<Reply> {
  if (!isCronAuthorized(req)) {
    const role = req.headers.get("x-role");
    if (!role) return { status: 401, body: { error: "Unauthorized" } };
    if (role !== "owner" && role !== "admin") return { status: 403, body: { error: "Forbidden" } };
  }
  const row = await getCached(SITE_MONITOR_SOURCE);
  if (!row) return { status: 200, body: { run: null, stale: true } };
  const run = row.data as { runAt?: string } | null;
  return { status: 200, body: { run: row.data, stale: isStale(run?.runAt, row.fetched_at, now) } };
}

export async function handlePost(
  req: { headers: { get(n: string): string | null }; text(): Promise<string> },
  save: (source: string, record: SiteMonitorRecord) => Promise<unknown>,
): Promise<Reply> {
  if (!isCronAuthorized(req)) return { status: 401, body: { error: "Unauthorized" } };
  const bad = { status: 400, body: { error: "Bad run" } };
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return bad;
  const text = await req.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return bad;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* rejected below */
  }
  const record = parseSiteMonitorRecord(parsed);
  if (!record) return bad;
  await save(SITE_MONITOR_SOURCE, record);
  return { status: 200, body: { ok: true } };
}
