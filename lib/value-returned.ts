// Data for the Value Returned page. Read only: every figure is read from the
// vcos_api_cache snapshots VCoS already keeps (lib/api-cache.ts getCached), never
// fetched live and never written. A feed older than 24 h is labelled "stale" and
// still shows its last numbers; a feed with no row is "missing" ("Not measured").
import { getCached } from "@/lib/api-cache";
import { ANALYTICS_SITES, SEARCH_CONSOLE_SITES } from "@/lib/constants";
import type { ClickUpData, Meeting, WebWorkMember, SlackData } from "@/lib/types";
import type { AnalyticsSnapshot } from "@/lib/google-analytics";
import type { SearchConsoleSnapshot } from "@/lib/search-console";
import { VALUE_RETURNED_CLICKUP_SOURCE, type ValueReturnedClickUp } from "@/lib/value-returned-clickup";

export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export type FeedState = "live" | "stale" | "missing";
export interface Feed<T> {
  /** vcos_api_cache source key */
  source: string;
  state: FeedState;
  fetchedAt: string | null;
  ageHours: number | null;
  data: T | null;
}

export function feedState(fetchedAt: string | null | undefined, now: number = Date.now()): FeedState {
  if (!fetchedAt) return "missing";
  const t = new Date(fetchedAt).getTime();
  if (!Number.isFinite(t)) return "missing";
  return now - t > STALE_AFTER_MS ? "stale" : "live";
}

export function makeFeed<T>(
  source: string,
  row: { data: unknown; fetched_at: string } | null,
  now: number = Date.now(),
): Feed<T> {
  const state = feedState(row?.fetched_at, now);
  if (!row || state === "missing" || row.data == null)
    return { source, state: "missing", fetchedAt: null, ageHours: null, data: null };
  return {
    source,
    state,
    fetchedAt: row.fetched_at,
    ageHours: Math.round(((now - new Date(row.fetched_at).getTime()) / 36e5) * 10) / 10,
    data: row.data as T,
  };
}

async function read<T>(source: string): Promise<Feed<T>> {
  try {
    return makeFeed<T>(source, await getCached(source));
  } catch {
    return makeFeed<T>(source, null);
  }
}

export interface ValueReturnedData {
  clickup: Feed<ClickUpData>;
  pipeline: Feed<ValueReturnedClickUp>;
  fireflies: Feed<{ meetings: Meeting[] }>;
  slack: Feed<SlackData>;
  webwork: Feed<{ members: WebWorkMember[] }>;
  ga4: Feed<AnalyticsSnapshot>[];
  searchConsole: Feed<SearchConsoleSnapshot>[];
}

export async function loadValueReturned(): Promise<ValueReturnedData> {
  const [clickup, pipeline, fireflies, slack, webwork, ga4, searchConsole] = await Promise.all([
    read<ClickUpData>("clickup"),
    read<ValueReturnedClickUp>(VALUE_RETURNED_CLICKUP_SOURCE),
    read<{ meetings: Meeting[] }>("fireflies"),
    read<SlackData>("slack"),
    read<{ members: WebWorkMember[] }>("webwork"),
    Promise.all(ANALYTICS_SITES.map((s) => read<AnalyticsSnapshot>(`analytics-${s.id}`))),
    Promise.all(SEARCH_CONSOLE_SITES.map((s) => read<SearchConsoleSnapshot>(`search-console-${s.id}`))),
  ]);
  return { clickup, pipeline, fireflies, slack, webwork, ga4, searchConsole };
}
