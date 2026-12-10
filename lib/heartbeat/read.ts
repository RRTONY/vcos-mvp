// What the page and GET route show: cached summaries only (no QuickBooks call).
import { getCached } from "@/lib/api-cache";
import { emptyMetric, type Metric } from "./freshness";
import { SUMMARY_SOURCE, type HeartbeatSummary } from "./refresh";
import { displayPeriod, type SpendMonth } from "./finance";
import { SOFTWARE_SPEND_SOURCE, type SoftwareSpend } from "./software-spend";

export interface HeartbeatView {
  cards: { key: string; title: string; metric: Metric; detail?: string }[];
  placeholders: { key: string; title: string; source: string }[];
  /** Cached monthly software totals and top vendors, for Value Returned. null = nothing synced. */
  software: { months: SpendMonth[]; topVendors: { vendor: string; total: number }[] } | null;
}

export const PLACEHOLDERS = [
  { key: "bill", title: "BILL.com", source: "BILL.com" },
  { key: "payroll", title: "Payroll totals (Gusto)", source: "Gusto" },
  { key: "banks", title: "Banks and cards", source: "Banks" },
  { key: "register", title: "Subscription Register", source: "Register" },
];

export async function readHeartbeat(): Promise<HeartbeatView> {
  const [sRow, spRow] = await Promise.all([
    getCached(SUMMARY_SOURCE).catch(() => null),
    getCached(SOFTWARE_SPEND_SOURCE).catch(() => null),
  ]);
  const s = (sRow?.data ?? null) as HeartbeatSummary | null;
  const sp = (spRow?.data ?? null) as (SoftwareSpend & { lastSync?: string }) | null;
  const spend: Metric = sp
    ? { value: sp.total, source: "QuickBooks", period: displayPeriod(sp.period), lastSync: sp.lastSync ?? spRow?.fetched_at ?? null }
    : emptyMetric("QuickBooks");
  const detail = sp?.topVendors?.length
    ? "Top vendors: " + sp.topVendors.slice(0, 3).map((v) => v.vendor).join(", ")
    : undefined;
  const shown = (m: Metric): Metric => ({ ...m, period: displayPeriod(m.period) });
  return {
    software: sp ? { months: sp.months ?? [], topVendors: sp.topVendors ?? [] } : null,
    cards: [
      { key: "software", title: "Software spend", metric: spend, detail },
      { key: "cash", title: "Cash", metric: shown(s?.cash ?? emptyMetric("QuickBooks")) },
      { key: "pl", title: "P&L (net income)", metric: shown(s?.profit ?? emptyMetric("QuickBooks")) },
      { key: "ar", title: "Receivables", metric: shown(s?.receivables ?? emptyMetric("QuickBooks")) },
      { key: "ap", title: "Payables", metric: shown(s?.payables ?? emptyMetric("QuickBooks")) },
    ],
    placeholders: PLACEHOLDERS,
  };
}
