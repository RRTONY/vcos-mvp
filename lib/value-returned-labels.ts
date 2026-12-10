// Freshness labels for the Value Returned page (M32). Reuses lib/heartbeat/freshness.ts:
// older than 24 h = "Stale · last sync <date time> PT"; no data = "Not measured".
// A relative word like "yesterday" is only shown while the snapshot is fresh.
import { freshness, type Freshness } from "@/lib/heartbeat/freshness";

export function formatPT(iso: string): string {
  return (
    new Date(iso).toLocaleString("en-US", {
      timeZone: "America/Los_Angeles",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }) + " PT"
  );
}

interface FeedLike {
  fetchedAt: string | null;
  data: unknown;
}

export function feedFreshness(feed: FeedLike, now: number = Date.now()): Freshness {
  return freshness({ value: feed.data == null ? null : 1, source: "", period: "", lastSync: feed.fetchedAt }, now);
}

/** "Not measured", "Stale · last sync Dec 3, 4:00 PM PT", or null when fresh. */
export function staleLabel(feed: FeedLike, now: number = Date.now()): string | null {
  const f = feedFreshness(feed, now);
  if (f === "Not measured") return "Not measured";
  if (f === "Stale") return `Stale · last sync ${feed.fetchedAt && !Number.isNaN(new Date(feed.fetchedAt).getTime()) ? formatPT(feed.fetchedAt) : "unknown"}`;
  return null;
}

/** Badge state and text from ONE freshness result, so colour and words cannot disagree. */
export function feedBadge(feed: FeedLike, now: number = Date.now()): { state: "live" | "stale" | "missing"; text: string } {
  const label = staleLabel(feed, now);
  if (label == null) return { state: "live", text: "live" };
  return { state: label === "Not measured" ? "missing" : "stale", text: label };
}

/** Period text: the normal range while fresh; stale keeps a range (never "yesterday"); no data = "n/a". The stale / not-measured wording lives only in the badge. */
export function periodLabel(feed: FeedLike, freshText: string, now: number = Date.now(), staleText: string = "n/a"): string {
  const b = feedBadge(feed, now);
  return b.state === "live" ? freshText : b.state === "stale" ? staleText : "n/a";
}
