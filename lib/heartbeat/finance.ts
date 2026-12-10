// Pure helpers for the QuickBooks figures shown on Value Returned and Heartbeat.
// Everything is derived from the cached Heartbeat summaries (lib/heartbeat/read.ts); no QuickBooks call.
import type { Metric } from "./freshness";
import { PACIFIC_TZ } from "@/lib/pacific-time";
import { formatPT } from "@/lib/value-returned-labels";

export interface SpendMonth { month: string; total: number }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthLabel = (ym: string): string => {
  const [y, m] = ym.split("-");
  const i = Number(m) - 1;
  return MONTHS[i] ? `${MONTHS[i]} ${y}` : ym;
};
// Pacific calendar date (YYYY-MM-DD) via en-CA; the business month and "today" are Pacific, not UTC.
const ptDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: PACIFIC_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const ymOf = (d: Date) => ptDate(d).slice(0, 7);
const prevYm = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};
const daysIn = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

/** "2026-07-01 to 2026-12-31" -> end never after today; current-month end gets "(month to date)". */
export function displayPeriod(period: string, now: number = Date.now()): string {
  const m = /^(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})/.exec(period);
  if (!m) return period;
  const today = ptDate(new Date(now));
  const end = m[2] > today ? today : m[2];
  return `${m[1]} to ${end}` + (end.slice(0, 7) === today.slice(0, 7) ? " (month to date)" : "");
}

export interface SoftwareCut {
  latest: string; // YYYY-MM
  baseline: string; // YYYY-MM, the previous full month
  latestTotal: number;
  baselineTotal: number;
  cut: number; // baseline - latest (negative = spend rose)
  pct: number | null; // cut / baseline, null when baseline is 0
  perDay: number; // cut spread over the latest month's days
  label: string; // "vs November 2026"
}

/** Latest full month vs the previous full month. null when the cache does not hold two consecutive full months. */
export function deriveSoftwareCut(months: SpendMonth[] | null | undefined, now: number = Date.now()): SoftwareCut | null {
  if (!months?.length) return null;
  const current = ymOf(new Date(now));
  const full = months.filter((m) => m.month < current && /^\d{4}-\d{2}$/.test(m.month) && Number.isFinite(m.total));
  if (full.length < 2) return null;
  const latest = full[full.length - 1];
  const base = full.find((m) => m.month === prevYm(latest.month));
  if (!base) return null;
  const cut = Math.round((base.total - latest.total) * 100) / 100;
  return {
    latest: latest.month,
    baseline: base.month,
    latestTotal: latest.total,
    baselineTotal: base.total,
    cut,
    pct: base.total > 0 ? cut / base.total : null,
    perDay: Math.round((cut / daysIn(latest.month)) * 100) / 100,
    label: `vs ${monthLabel(base.month)}`,
  };
}

export interface FinanceVR {
  spend: Metric; // current period software spend
  topVendors: { vendor: string; total: number }[];
  cut: SoftwareCut | null;
}

/** null = the viewer may not see Heartbeat: Value Returned keeps "Not measured · restricted". */
export function financeForViewer(
  canSee: boolean,
  view: { spend: Metric; months: SpendMonth[] | null; topVendors: { vendor: string; total: number }[] },
  now: number = Date.now(),
): FinanceVR | null {
  if (!canSee) return null;
  return { spend: view.spend, topVendors: view.topVendors, cut: deriveSoftwareCut(view.months, now) };
}

/** Heartbeat banner after connecting: shows the newest card sync once any card has synced. */
export function connectedBanner(lastSyncs: (string | null)[], fallback: string): string {
  const times = lastSyncs.filter((s): s is string => !!s && !Number.isNaN(new Date(s).getTime()));
  if (!times.length) return fallback;
  const newest = times.reduce((a, b) => (new Date(a) > new Date(b) ? a : b));
  return `QuickBooks connected · last sync ${formatPT(newest)}`;
}
