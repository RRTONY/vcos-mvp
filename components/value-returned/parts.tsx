import type { ReactNode } from "react";
import type { Feed } from "@/lib/value-returned";

export const ymd = (d: string) => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d);
export const n = (v: number) => v.toLocaleString("en-US");
export const pt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }) + " PT";

export function Meta({ feed, period }: { feed: Feed<unknown>; period: string }) {
  return (
    <p className="feed-meta">
      <span>Source: VCoS cache “{feed.source}”</span>
      <span>Period: {period}</span>
      <span>Fetched: {feed.fetchedAt ? pt(feed.fetchedAt) : "never"}</span>
      <span className={`badge-${feed.state}`} data-state={feed.state}>
        {feed.state === "live" ? "live" : feed.state === "stale" ? `stale (${feed.ageHours} h old)` : "not measured"}
      </span>
    </p>
  );
}

export function NotMeasured({ children }: { children?: ReactNode }) {
  return <span className="nm">{children ?? "Not measured"}</span>;
}

export function Card({ title, feed, period, children }: { title: string; feed: Feed<unknown>; period: string; children: ReactNode }) {
  return (
    <article className="card">
      <h3>{title}</h3>
      {feed.data ? children : <p><NotMeasured /> No cached snapshot yet.</p>}
      <Meta feed={feed} period={period} />
    </article>
  );
}

/** Disabled control with the reason next to it. */
export const SOON = "Coming soon";
