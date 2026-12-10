// Every Heartbeat figure carries where it came from and when. null = never measured.
export interface Metric {
  value: number | null;
  source: string;
  period: string;
  lastSync: string | null; // ISO time
}

export type Freshness = "Not measured" | "Stale" | "Fresh";

export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export function freshness(m: Metric, now: number = Date.now()): Freshness {
  if (m.value === null || m.value === undefined) return "Not measured";
  const t = m.lastSync ? new Date(m.lastSync).getTime() : NaN;
  if (Number.isNaN(t) || now - t > STALE_AFTER_MS) return "Stale";
  return "Fresh";
}

export function emptyMetric(source: string, period = "-"): Metric {
  return { value: null, source, period, lastSync: null };
}
