import type { ReactNode } from "react";
import { ANALYTICS_SITES, SEARCH_CONSOLE_SITES } from "@/lib/constants";
import type { Feed, ValueReturnedData } from "@/lib/value-returned";

// Scoped to the .vr wrapper (value-returned.css, imported by the page) so the
// rest of VCoS is unchanged. Look follows Tony's owner-only preview.

const ymd = (d: string) => (/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d);
const n = (v: number) => v.toLocaleString("en-US");
const pt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }) + " PT";

function Meta({ feed, period }: { feed: Feed<unknown>; period: string }) {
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

function NotMeasured({ children }: { children?: ReactNode }) {
  return <span className="nm">{children ?? "Not measured"}</span>;
}

function Card({ title, feed, period, children }: { title: string; feed: Feed<unknown>; period: string; children: ReactNode }) {
  return (
    <article className="card">
      <h3>{title}</h3>
      {feed.data ? children : <p><NotMeasured /> No cached snapshot yet.</p>}
      <Meta feed={feed} period={period} />
    </article>
  );
}

const ELEMENTS = [
  { k: "earth", eyebrow: "Earth · Stability", h: "Close risk with proof", t: "90%", tv: "90%", q: "Eligible closures with a passing recheck and an evidence link.",
    svg: <><path d="M4 37 19 13l9 12 7-8 9 20z" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m14 22 5 4 5-4m-9 16h25" fill="none" stroke="currentColor" strokeWidth="1.5" /></> },
  { k: "water", eyebrow: "Water · Friction", h: "Fewer avoidable escalations", t: "25% fewer", tv: "25%", q: "Compared with the first verified week. Long-run target: zero avoidable escalations.",
    svg: <path d="M4 18c9 0 9-6 17-6s8 6 17 6h6M4 26c9 0 9-6 17-6s8 6 17 6h6M4 34c9 0 9-6 17-6s8 6 17 6h6" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" /> },
  { k: "air", eyebrow: "Air · Time", h: "Return time for selling", t: "60 min / week", tv: "100%", q: "Time reclaimed and used for selling, net of time Tony spent on the work.",
    svg: <path d="M4 18h25c11 0 12-12 3-12m-23 20h30c8 0 8 11 1 11m-33-3h18c7 0 8 10 0 10" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" /> },
  { k: "fire", eyebrow: "Fire · Value", h: "Make work pay back", t: "+25% net", tv: "25%", q: "Verified benefit after labor and direct cost, as a share of that cost.",
    svg: <path d="M24 5c4 9 1 15-2 19 6-1 8-5 9-9 9 7 11 17 6 23-6 8-20 8-26 0-5-7-2-17 4-22-1 7 2 11 5 12-2-9 2-15 4-23z" fill="none" stroke="currentColor" strokeWidth="2" /> },
] as const;

export default function ValueReturnedView({ data }: { data: ValueReturnedData }) {
  const { clickup, fireflies, slack, webwork, ga4, searchConsole } = data;
  const cu = clickup.data;
  const owners = cu?.assigneeStats ? Object.entries(cu.assigneeStats).sort((a, b) => b[1].total - a[1].total) : [];
  const meetings = fireflies.data?.meetings ?? [];
  const members = webwork.data?.members ?? [];
  const sum = (f: (m: (typeof members)[number]) => number) => members.reduce((s, m) => s + f(m), 0);
  const ga4Live = ga4.find((f) => f.data);

  return (
    <div className="vr">
      <div className="vr-wrap">
        <nav className="vr-nav" aria-label="Value Returned sections">
          <a href="#connections">Connections</a>
          <a href="#betterment">Betterment</a>
        </nav>
        <div className="flag">OWNER-ONLY PREVIEW · NOT A GENERATED REPORT</div>
        <section className="hero ux-hero">
          <div>
            <p className="eyebrow">CEO Command Centre · cross-system evidence</p>
            <h1>Value Returned</h1>
            <p>Sam’s measure is time handed back for selling, not problems spotted. Show the proof before we count it.</p>
            <div className="kpirow">
              {[
                ["Selling time returned", "Reclaimed and used for selling. Not free blocks alone."],
                ["CEO time consumed", "Reading, deciding, fixing and rechecking."],
                ["CEO interventions", "Target: zero preventable entries, with risks covered."],
              ].map(([h, q]) => (
                <div className="card" key={h}>
                  <p className="eyebrow">{h}</p>
                  <div className="kpi">Not measured</div>
                  <p className="quiet">{q}</p>
                </div>
              ))}
            </div>
            <figure className="hero-story">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/value-art.svg" width={940} height={350} alt="A tangled line passes through an evidence stamp and becomes a clear path around a clock." />
              <figcaption><span>01 · Untangle work</span><span>02 · Prove the change</span><span>03 · Get time back</span></figcaption>
            </figure>
          </div>
          <aside className="card">
            <p className="eyebrow">Better or worse · right-hand meter</p>
            <h3>Company outcomes</h3>
            <div className="metric">
              <div className="value-line"><strong>Company trend</strong><span className="ungraded">Unscored</span></div>
              <div className="rail unknown" />
            </div>
            {ga4.map((f, i) => {
              const s = f.data;
              const label = ANALYTICS_SITES[i].label;
              return (
                <div className="metric" key={f.source}>
                  <div className="value-line">
                    <strong>{label} GA4 sessions</strong>
                    {s ? <span className="delta" data-state={f.state}>{n(s.yesterday.sessions)} yesterday</span> : <span className="ungraded">Feed missing</span>}
                  </div>
                  <div className="rail unknown" />
                  <Meta feed={f} period={s ? `yesterday; today so far ${n(s.today.sessions)}` : "n/a"} />
                </div>
              );
            })}
            <p className="quiet" style={{ marginTop: 11 }}>Traffic is not conversion or company health. No comparison is scored.</p>
          </aside>
        </section>

        <section className="section connect" id="connections" aria-labelledby="connection-title">
          <p className="eyebrow">One front door · private evidence workspace</p>
          <h2 id="connection-title">What’s actually connected?</h2>
          <p className="quiet">Numbers below are read from VCoS’s own cached snapshots. A snapshot older than 24 hours is labelled stale and keeps its last values. Anything VCoS does not hold stays “Not measured”.</p>
          <div className="connect-grid">
            <Card title="ClickUp tasks" feed={clickup} period="open tasks in the nine personal lists, as of fetch">
              <p><span className="big">{n(cu?.totalTasks ?? 0)}</span> open · <b>{n(cu?.overdue ?? 0)}</b> overdue</p>
              {owners.length > 0 && (
                <table className="feed-table"><thead><tr><th>Owner</th><th>Open</th><th>Overdue</th></tr></thead>
                  <tbody>{owners.map(([name, s]) => <tr key={name}><td>{name}</td><td>{n(s.total)}</td><td>{n(s.overdue)}</td></tr>)}</tbody></table>
              )}
              <p className="quiet">Closed tasks: <NotMeasured />. VCoS only caches open tasks.</p>
            </Card>
            <article className="card">
              <h3>CLIENTS, RELATIONSHIPS, AGREEMENTS STATUS</h3>
              <p><NotMeasured /> Record counts for these ClickUp lists are not cached in VCoS (it only reads the nine personal task lists).</p>
            </article>
            <Card title="Fireflies" feed={fireflies} period="meetings in the cached snapshot">
              <p><span className="big">{n(meetings.length)}</span> meetings · <b>{n(meetings.filter((m) => m.actionItems && m.actionItems.trim()).length)}</b> with action items</p>
            </Card>
            <Card title="Slack" feed={slack} period={slack.data?.weeklyReports?.week ?? "current report week"}>
              {slack.data?.weeklyReports && <p><b>{n(slack.data.weeklyReports.filed.length)}</b> weekly reports filed · <b>{n(slack.data.weeklyReports.missing.length)}</b> missing</p>}
              {slack.data?.slackStats && <p><b>{n(slack.data.slackStats.totalMessages)}</b> messages · <b>{n(slack.data.slackStats.activeMembers)}</b> active members</p>}
            </Card>
            <Card title="WebWork hours" feed={webwork} period="this week, as cached">
              <p><span className="big">{n(Math.round(sum((m) => m.totalHours) * 10) / 10)}</span> hours logged · {n(members.length)} people</p>
            </Card>
            {ga4.map((f, i) => (
              <Card key={f.source} title={`GA4 · ${ANALYTICS_SITES[i].label}`} feed={f} period={f.data?.trend?.length ? `${ymd(f.data.trend[0].date)} to ${ymd(f.data.trend[f.data.trend.length - 1].date)}` : "not recorded"}>
                {f.data?.trend?.length ? <p><span className="big">{n(f.data.trend.reduce((s, d) => s + d.sessions, 0))}</span> sessions in that range</p> : <p><NotMeasured /> No daily trend in the snapshot.</p>}
              </Card>
            ))}
            {searchConsole.map((f, i) => (
              <Card key={f.source} title={`Search Console · ${SEARCH_CONSOLE_SITES[i].label}`} feed={f} period={f.data?.from && f.data?.to ? `${f.data.from} to ${f.data.to}` : "not recorded"}>
                <p><span className="big">{n(f.data?.current?.clicks ?? 0)}</span> clicks · <b>{n(f.data?.current?.impressions ?? 0)}</b> impressions</p>
              </Card>
            ))}
          </div>
          {!ga4Live && <p className="quiet">No GA4 snapshot is cached yet.</p>}
        </section>

        <section className="board-story" id="betterment" aria-labelledby="betterment-title">
          <div className="story-lead">
            <p className="eyebrow">The betterment story</p>
            <h2 id="betterment-title">Where the work goes next.</h2>
            <p>A reading in four elements. The notch is the target; a hatched track means no verified current result.</p>
          </div>
          <div className="element-grid">
            {ELEMENTS.map((e) => (
              <article className={`element ${e.k}`} key={e.k}>
                <div className="element-heading">
                  <svg viewBox="0 0 48 48" aria-hidden="true">{e.svg}</svg>
                  <div><p className="eyebrow">{e.eyebrow}</p><h3>{e.h}</h3></div>
                </div>
                <div className="elem-result">Not measured</div>
                <div className="target-track" style={{ ["--target" as string]: e.tv }} aria-hidden="true"><span /></div>
                <p className="elem-target">Proposed target <b>{e.t}</b></p>
                <p className="quiet">{e.q}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
