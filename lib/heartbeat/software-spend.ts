// Software spend from QuickBooks reports: monthly totals of accounts whose name
// matches HEARTBEAT_SOFTWARE_ACCOUNTS (comma list, case-insensitive substring) and
// the top vendors. Summary only: no account numbers, no raw transactions.
export const DEFAULT_SOFTWARE_PATTERN = "software|subscription|saas|dues";
export const SOFTWARE_SPEND_SOURCE = "heartbeat:qbo:software-spend";

interface ColData { value?: string; id?: string }
interface Row {
  type?: string;
  group?: string;
  Header?: { ColData?: ColData[] };
  Summary?: { ColData?: ColData[] };
  ColData?: ColData[];
  Rows?: { Row?: Row[] };
}
export interface QboReport {
  Header?: { StartPeriod?: string; EndPeriod?: string };
  Columns?: { Column?: { ColTitle?: string; MetaData?: { Name: string; Value: string }[] }[] };
  Rows?: { Row?: Row[] };
}

export interface SoftwareSpend {
  months: { month: string; total: number }[];
  total: number;
  topVendors: { vendor: string; total: number }[];
  period: string;
}

export function softwareMatcher(env: string | undefined = process.env.HEARTBEAT_SOFTWARE_ACCOUNTS): RegExp {
  const list = (env ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const src = list.length
    ? list.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
    : DEFAULT_SOFTWARE_PATTERN;
  return new RegExp(src, "i");
}

const num = (v?: string) => {
  const n = parseFloat((v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

function sectionName(r: Row): string {
  return r.Header?.ColData?.[0]?.value ?? r.Summary?.ColData?.[0]?.value ?? "";
}

/** Monthly totals of matching accounts from a P&L summarised by month. */
export function parseSoftwareMonths(report: QboReport, match: RegExp): { month: string; total: number }[] {
  const cols = report.Columns?.Column ?? [];
  const monthIdx: { i: number; label: string }[] = [];
  cols.forEach((c, i) => {
    if (i === 0 || /total/i.test(c.ColTitle ?? "")) return;
    const start = c.MetaData?.find((m) => m.Name === "StartDate")?.Value;
    monthIdx.push({ i, label: start ? start.slice(0, 7) : (c.ColTitle ?? String(i)) });
  });
  const totals = monthIdx.map(() => 0);
  const add = (cd: ColData[] | undefined) => {
    if (!cd) return;
    monthIdx.forEach((m, k) => (totals[k] += num(cd[m.i]?.value)));
  };
  const walk = (rows: Row[] | undefined) => {
    for (const r of rows ?? []) {
      if (r.type === "Data" || r.ColData) {
        if (match.test(r.ColData?.[0]?.value ?? "")) add(r.ColData);
      } else if (r.Rows?.Row) {
        // A matching parent account counts once, through its summary row.
        if (match.test(sectionName(r)) && r.Summary) add(r.Summary.ColData);
        else walk(r.Rows.Row);
      }
    }
  };
  walk(report.Rows?.Row);
  return monthIdx.map((m, k) => ({ month: m.label, total: round2(totals[k]) }));
}

/** Top vendors (by name column) inside matching sections of a ProfitAndLossDetail report. */
export function parseTopVendors(report: QboReport, match: RegExp, limit = 5): { vendor: string; total: number }[] {
  const cols = report.Columns?.Column ?? [];
  const nameI = cols.findIndex((c) => /^name$/i.test(c.ColTitle ?? ""));
  const amtI = cols.findIndex((c) => /^amount$/i.test(c.ColTitle ?? ""));
  if (nameI < 0 || amtI < 0) return [];
  const by = new Map<string, number>();
  const collect = (rows: Row[] | undefined) => {
    for (const r of rows ?? []) {
      if (r.type === "Data" || r.ColData) {
        const v = (r.ColData?.[nameI]?.value ?? "").trim() || "(no vendor)";
        by.set(v, (by.get(v) ?? 0) + num(r.ColData?.[amtI]?.value));
      } else collect(r.Rows?.Row);
    }
  };
  const walk = (rows: Row[] | undefined) => {
    for (const r of rows ?? []) {
      if (!r.Rows?.Row) continue;
      if (match.test(sectionName(r))) collect(r.Rows.Row);
      else walk(r.Rows.Row);
    }
  };
  walk(report.Rows?.Row);
  return [...by.entries()]
    .map(([vendor, total]) => ({ vendor, total: round2(total) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function buildSoftwareSpend(pl: QboReport, detail: QboReport | null, match = softwareMatcher()): SoftwareSpend {
  const months = parseSoftwareMonths(pl, match);
  return {
    months,
    total: round2(months.reduce((s, m) => s + m.total, 0)),
    topVendors: detail ? parseTopVendors(detail, match) : [],
    period: `${pl.Header?.StartPeriod ?? ""} to ${pl.Header?.EndPeriod ?? ""}`.trim(),
  };
}

/** First row (any depth) whose label matches; returns its last numeric column. */
export function findTotal(report: QboReport, label: RegExp): number | null {
  const walk = (rows: Row[] | undefined): number | null => {
    for (const r of rows ?? []) {
      const cd = r.Summary?.ColData ?? r.ColData ?? r.Header?.ColData;
      if (cd && label.test(cd[0]?.value ?? "") && cd.length > 1) {
        const v = cd[cd.length - 1]?.value;
        if (v !== undefined && v !== "") return num(v);
      }
      const inner = walk(r.Rows?.Row);
      if (inner !== null) return inner;
    }
    return null;
  };
  return walk(report.Rows?.Row);
}
