import type { ReactNode } from "react";
import type { Feed } from "@/lib/value-returned";
import { feedBadge, formatPT } from "@/lib/value-returned-labels";

export const ymd = (d: string) => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d);
export const n = (v: number) => v.toLocaleString("en-US");
export const pt = formatPT;

export function Meta({ feed, period }: { feed: Feed<unknown>; period: string }) {
  const badge = feedBadge(feed);
  return (
    <p className="feed-meta">
      <span>Source: VCoS cache “{feed.source}”</span>
      <span>Period: {period}</span>
      <span>Fetched: {feed.fetchedAt ? pt(feed.fetchedAt) : "never"}</span>
      <span className={`badge-${badge.state}`} data-state={badge.state}>
        {badge.text}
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
