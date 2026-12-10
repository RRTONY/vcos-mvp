// Pulls the Heartbeat figures from QuickBooks and stores SUMMARIES in vcos_api_cache
// (existing table, no new table). Never throws: not configured or a failed call is
// reported in the result and the page shows "Not measured".
import { getCached, recordSuccess } from "@/lib/api-cache";
import { emptyMetric, type Metric } from "./freshness";
import { openQbo, TOKEN_SOURCE, type QboEnv, type TokenStore } from "./qbo-client";
import {
  buildSoftwareSpend,
  findTotal,
  SOFTWARE_SPEND_SOURCE,
  type QboReport,
  type SoftwareSpend,
} from "./software-spend";

export const SUMMARY_SOURCE = "heartbeat:qbo:summary";

export interface HeartbeatSummary {
  cash: Metric;
  profit: Metric;
  receivables: Metric;
  payables: Metric;
}

export const dbTokenStore: TokenStore = {
  async load() {
    const row = await getCached(TOKEN_SOURCE);
    return (row?.data as { blob?: string } | null)?.blob ?? null;
  },
  async save(blob) {
    await recordSuccess(TOKEN_SOURCE, { blob });
  },
};

function lastMonths(n: number, now = new Date()) {
  // End = today (month to date), not the month end: a future end date showed on the page.
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1), 1));
  const f = (d: Date) => d.toISOString().slice(0, 10);
  return { start: f(start), end: f(end) };
}

export async function runHeartbeatRefresh(env?: QboEnv): Promise<{ ok: boolean; status: string }> {
  const q = await openQbo({ env, store: dbTokenStore });
  if (!q.ok) return { ok: false, status: q.reason };
  const { start, end } = lastMonths(6);
  const now = new Date().toISOString();
  const range = `${start} to ${end}`;

  const [plMonthly, detail, pl, bs, ar, ap] = await Promise.all([
    q.report<QboReport>("ProfitAndLoss", { start_date: start, end_date: end, summarize_column_by: "Month" }),
    q.report<QboReport>("ProfitAndLossDetail", { start_date: start, end_date: end }),
    q.report<QboReport>("ProfitAndLoss", { start_date: start, end_date: end }),
    q.report<QboReport>("BalanceSheet", { date_macro: "Today" }),
    q.report<QboReport>("AgedReceivables", {}),
    q.report<QboReport>("AgedPayables", {}),
  ]);

  let ok = true;
  if (plMonthly.ok) {
    const spend: SoftwareSpend & { lastSync: string } = {
      ...buildSoftwareSpend(plMonthly.data, detail.ok ? detail.data : null),
      lastSync: now,
    };
    await recordSuccess(SOFTWARE_SPEND_SOURCE, spend);
  } else ok = false;

  const m = (src: string, period: string, r: { ok: boolean; data?: QboReport }, label: RegExp): Metric =>
    r.ok && r.data
      ? { value: findTotal(r.data, label), source: src, period, lastSync: now }
      : emptyMetric(src, period);
  const summary: HeartbeatSummary = {
    cash: m("QuickBooks", "as of today", bs, /^total bank accounts$/i),
    profit: m("QuickBooks", range, pl, /^net income$/i),
    receivables: m("QuickBooks", "as of today", ar, /^total$/i),
    payables: m("QuickBooks", "as of today", ap, /^total$/i),
  };
  await recordSuccess(SUMMARY_SOURCE, summary);
  if (!(pl.ok && bs.ok && ar.ok && ap.ok)) ok = false;
  return { ok, status: ok ? "synced" : "partial" };
}
