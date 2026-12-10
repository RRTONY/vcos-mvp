import { strip } from "./clean-text.ts";

export const MAX_BODY_BYTES = 64 * 1024;
const MAX_SITES = 20;
const MAX_FAILURES = 50;
const MAX_REASONS = 5;
const MAX_STR = 220;
const MAX_COUNT = 100_000;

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

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_COUNT ? v : null);

// Rebuilds the stored record from an allow-list. Returns null when the shape is wrong (caller answers 400).
// Unknown fields are dropped; failures (50/site), reasons (5/failure) and strings (220 chars) are capped.
export function parseSiteMonitorRecord(body: unknown): SiteMonitorRecord | null {
  if (!isObj(body) || typeof body.runAt !== "string" || !Array.isArray(body.sites)) return null;
  const t = Date.parse(body.runAt);
  if (!Number.isFinite(t)) return null;
  if (body.sites.length > MAX_SITES) return null;
  const sites: SiteMonitorRecord["sites"] = [];
  for (const s of body.sites) {
    if (!isObj(s) || typeof s.site !== "string" || !s.site.trim() || !Array.isArray(s.failures)) return null;
    const total = count(s.total), ok = count(s.ok), failed = count(s.failed);
    if (total === null || ok === null || failed === null) return null;
    const failures: SiteMonitorRecord["sites"][number]["failures"] = [];
    for (const f of s.failures.slice(0, MAX_FAILURES)) {
      if (!isObj(f) || typeof f.page !== "string" || !Array.isArray(f.reasons)) return null;
      if (!f.reasons.every((r) => typeof r === "string")) return null;
      failures.push({
        page: strip(f.page, MAX_STR),
        reasons: (f.reasons as string[]).slice(0, MAX_REASONS).map((r) => strip(r, MAX_STR)),
      });
    }
    sites.push({ site: strip(s.site, MAX_STR), total, ok, failed, failures });
  }
  return { runAt: new Date(t).toISOString(), sites };
}
