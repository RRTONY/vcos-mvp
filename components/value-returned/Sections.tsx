import { ANALYTICS_SITES } from "@/lib/constants";
import type { ValueReturnedData } from "@/lib/value-returned";
import { monthLabel, type FinanceVR } from "@/lib/heartbeat/finance";
import { feedBadge, periodLabel } from "@/lib/value-returned-labels";
import CopyBrief from "./CopyBrief";
import TeamTabs from "./TeamTabs";
import { Meta, NotMeasured, SOON, n, pt } from "./parts";

// Every section follows Tony's preview. Wording is kept; every figure is either read
// from a VCoS cache snapshot (with source, period, fetched time and live/stale) or
// shown as "Not measured". Controls that are not wired yet are disabled.

const SLACK = "https://ramprate.slack.com/archives/C08K6KM53FV/";
const BRIEF =
  "In the existing VCoS repository, add a server-side Pulse sync receipt scoped to the approved Vercel project/environment. Require authenticated success, run ID, evidence URL, and freshness within the agreed window. Reject stale, missing, wrong-scope or failed receipts; never render/export a report from the browser alone. Capture source IDs, deduplicate retries, attach open/close proof to ClickUp, and add no-spam acceptance tests. Instrument CEO active minutes, verified net freed minutes, calendar selling use, and production conversions without capturing personal message contents. Preview privately; do not deploy production or execute a Yes/No action without approval.";

type D = { data: ValueReturnedData };

export function Gate() {
  return (
    <section className="gate" id="sync">
      <p className="eyebrow">Live release gate</p>
      <h3>Report generation blocked</h3>
      <p>VCoS is on Netlify. The exact production source and a fresh authenticated sync receipt for the report feed remain unverified.</p>
      <div className="links">
        <button disabled title={SOON}>Generate report</button>
        <span className="quiet">{SOON}</span>
        <a href="/">Open VCoS</a>
      </div>
    </section>
  );
}

export function Operations({ data }: D) {
  const { clickup, webwork } = data;
  const hours = webwork.data ? Math.round(webwork.data.members.reduce((s, m) => s + m.totalHours, 0) * 10) / 10 : null;
  return (
    <section className="section" id="operations">
      <p className="eyebrow">Operations · HR · controls</p>
      <h2>Work shipped vs. work proved.</h2>
      <div className="connect-grid">
        <article className="card">
          <h3><NotMeasured /> meeting tasks created</h3>
          <p>Reported in the recaps. This measures task creation, not task completion or CEO hours saved. Next: match a small set to accepted outcomes.</p>
          <a href={`${SLACK}p1796682965438109`}>Darryl’s Dec 7 reconciliation</a>
        </article>
        <article className="card">
          <h3>{clickup.data ? <>{n(clickup.data.overdue ?? 0)} overdue tasks</> : <><NotMeasured /> overdue records</>}</h3>
          <p>Some are old or CRM records. Treat this as a triage queue, not a team score. Next: remove stale duplicates; then separate real commitments from pipeline records.</p>
          <a href={`${SLACK}p1796683029577009`}>Source and caveats</a>
          <Meta feed={clickup} period="open tasks in the nine personal lists" />
        </article>
        <article className="card">
          <h3>Time allocation disagrees</h3>
          <p>Sam’s and Darryl’s views disagree about WebWork coverage. Do not credit time returned until the same export, dates, work items and owner agree.{" "}
            {hours !== null ? <>WebWork hours in VCoS: <b>{n(hours)}</b>.</> : <>WebWork hours: <NotMeasured />.</>}</p>
          <a href={`${SLACK}p1796682965438109`}>Reported hours and mismatch</a>
          <Meta feed={webwork} period="this week, as cached" />
        </article>
        <article className="card">
          <h3><NotMeasured /> portal checks</h3>
          <p>Chit reports live checks and restored form capture. A qualified inquiry and a human reply still need to be traced together.</p>
          <a href={`${SLACK}p1796421850650079`}>Chit’s work note</a>
        </article>
      </div>
    </section>
  );
}

export function Hr() {
  return (
    <section className="section" id="hr">
      <p className="eyebrow">HR · Gusto · payroll boundaries</p>
      <h2>Payroll and staffing</h2>
      <div className="connect-grid">
        <article className="card">
          <h3>Pay schedule: <NotMeasured>Not measured · restricted</NotMeasured></h3>
          <p>Gusto is not connected to VCoS. A schedule is metadata only, not a paid-run receipt, and no department rows establish your organizational structure.</p>
          <a href="https://app.gusto.com/">Review in Gusto</a>
        </article>
        <article className="card">
          <h3>Payroll and marketing coverage</h3>
          <p>Payroll status and the marketing coverage question come from the weekly recaps. Keep staffing follow-up and individual pay records in their source systems. <NotMeasured>Not measured · restricted</NotMeasured></p>
          <a href={`${SLACK}p1796627293193759`}>Payroll status evidence</a> · <a href={`${SLACK}p1796683029577009`}>Staffing exception</a>
        </article>
      </div>
    </section>
  );
}

export function Commercial({ data }: D) {
  const { pipeline } = data;
  const c = pipeline.data?.lists.find((l) => l.name === "CLIENTS");
  return (
    <section className="section" id="commercial">
      <p className="eyebrow">Sales · Business development</p>
      <h2>What moved toward a decision?</h2>
      <div className="connect-grid">
        <article className="card">
          <h3>Sales · Tailored Script</h3>
          <p>Discovery is on the calendar. Define scope, economics, and a start decision. Talked about and scheduled do not mean won. Date: <NotMeasured /></p>
          <a href="https://calendar.google.com/">Open the calendar event</a>
        </article>
        <article className="card">
          <h3>BD · DGEN / Cole</h3>
          <p>Rob reports a partner call requested but not booked. Next proof is an accepted invitation with decision-makers and an agenda.</p>
          <a href={`${SLACK}p1796643578135339`}>Source commitment</a>
        </article>
        <article className="card">
          <h3>BD · Kula</h3>
          <p>Outreach reported sent. No reply was documented in the latest reviewed report. Confirm the next step instead of treating the outreach as progression.</p>
          <a href={`${SLACK}p1796643578135339`}>Source follow-up</a>
        </article>
        <article className="card">
          <h3>Sales attribution</h3>
          <p>GA4 can show interest, not ownership or cash. Show deal value, stages and collections only when backed by a CRM row or accounting receipt. Deal value: <NotMeasured />.</p>
          {c ? (
            <p>ClickUp CLIENTS by stage: <b>{n(c.byStatus["proposal out"] ?? 0)}</b> proposal out · <b>{n(c.byStatus["negotiation"] ?? 0)}</b> negotiation · <b>{n(c.byStatus["active"] ?? 0)}</b> active.</p>
          ) : (
            <p>ClickUp stage counts: <NotMeasured /></p>
          )}
          <a href="#growth">Digital demand evidence</a>
          <Meta feed={pipeline} period="records by status at fetch" />
        </article>
      </div>
    </section>
  );
}

export function Meetings({ data }: D) {
  const { fireflies } = data;
  const meetings = fireflies.data?.meetings ?? [];
  const withActions = meetings.filter((m) => m.actionItems && m.actionItems.trim()).length;
  return (
    <section className="section" id="meetings">
      <p className="eyebrow">Requests · unfinished · failed · Fireflies</p>
      <h2>The meeting is over when the work closes.</h2>
      <div className="connect-grid">
        <article className="card">
          <h3>Requests and RSVPs</h3>
          <p><NotMeasured /> visible calendar events · <NotMeasured /> need a response · <NotMeasured /> tentative. Calendar is not connected to VCoS.</p>
          <a href="https://calendar.google.com/">Review requests in Calendar</a>
        </article>
        <article className="card">
          <h3>Unfinished follow-up</h3>
          <p>
            {fireflies.data ? <><b>{n(meetings.length - withActions)}</b> cached meetings have no action items. </> : null}
            Follow-up closure has not been verified. A reschedule is not a failed outcome.
          </p>
          <a href="https://app.fireflies.ai/">Open Fireflies evidence</a>
          <Meta feed={fireflies} period="meetings in the cached snapshot" />
        </article>
        <article className="card">
          <h3>Failed meetings</h3>
          <p><b>Not measured.</b> A declined invite, moved slot, or absent transcript cannot establish a no-show, failed meeting, or bad outcome. Count only explicit failure with an owner and a next action.</p>
          <a href="#connections">Coverage and definitions</a>
        </article>
        <article className="card">
          <h3>Fireflies capture</h3>
          {fireflies.data ? (
            <p><b>{n(meetings.length)}</b> returned RampRate title matches, <b>{n(withActions)}</b> with action items. This capped sample is not the full meeting denominator and may include duplicate recordings.</p>
          ) : (
            <p><NotMeasured /> No cached snapshot yet.</p>
          )}
          <a href="https://app.fireflies.ai/">Fireflies workspace</a>
          <Meta feed={fireflies} period="meetings in the cached snapshot" />
        </article>
      </div>
    </section>
  );
}

export function DecisionDesk() {
  return (
    <section className="section decision" id="decision">
      <p className="eyebrow">One tap · no typing</p>
      <h2>Decision desk</h2>
      <div className="action-rail" id="review-next">
        <p className="eyebrow">Who moves it next</p>
        <div className="action-row"><span className="action-state hold">Blocked</span><div><h3>Confirm the live report feed</h3><p className="quiet">Proposed: Darryl + Chit. A fresh authenticated receipt for the correct feed clears the gate.</p></div><a href="#sync">See release gate</a></div>
        <div className="action-row"><span className="action-state team">Team</span><div><h3>Prove one full inquiry handoff</h3><p className="quiet">Chit + Sam. Browser submission → CRM receipt → human reply. Pageviews stop at the first step.</p></div><a href={`${SLACK}p1796421850573419`}>See Friday evidence</a></div>
        <div className="action-row"><span className="action-state team">Team</span><div><h3>Record the first selling block returned</h3><p className="quiet">Proposed: Sam. Link the work Tony no longer handled and the selling time actually used.</p></div><a href="#team">Build the proof note</a></div>
        <p className="quiet action-boundary">This is a handoff list, not a live CEO decision queue. Use VCoS to confirm what actually needs a decision.</p>
      </div>
      <div className="card">
        <h3>Demo: Is the handoff test ready for Tony?</h3>
        <div className="pills"><span>Importance: not measured · example</span><span>Time to resolution: not measured · example</span><span>Proposed owner: Sam</span></div>
        <p>Resolve: check form → confirm receipt → archive proof. Escalate only if the owner cannot clear the blocker.</p>
        <div className="tabs">
          <button type="button" disabled aria-pressed="false">Yes</button>
          <button type="button" disabled aria-pressed="false">No</button>
          <a href="/">Real decisions in VCoS</a>
        </div>
        <p className="quiet" role="status">{SOON}. Not wired yet: no approval is sent or acted on.</p>
      </div>
    </section>
  );
}

function GaCard({ data, i }: D & { i: number }) {
  const f = data.ga4[i];
  const s = f.data;
  const b = feedBadge(f);
  const stale = b.state === "stale";
  return (
    <div className="card">
      <h3>{ANALYTICS_SITES[i].label} · GA4</h3>
      {s ? (
        <>
          {stale ? (
            <>
              <div className="kpi kpi-stale" data-state={b.state}>{n(s.yesterday.sessions)}</div>
              <p className="quiet">{`sessions in the last snapshot · ${n(s.yesterday.pageviews)} views`}</p>
            </>
          ) : (
            <>
              <div className="kpi">{n(s.yesterday.sessions)}</div>
              <p className="quiet">{`sessions yesterday · ${n(s.yesterday.pageviews)} views`}</p>
            </>
          )}
        </>
      ) : (
        <>
          <div className="kpi">No feed</div>
          <p className="quiet">Not zero traffic.</p>
        </>
      )}
      <div className="rail unknown" />
      <Meta feed={f} period={periodLabel(f, "yesterday")} />
    </div>
  );
}

export function Growth({ data }: D) {
  const { ga4, searchConsole } = data;
  const rr = ga4[0];
  const pages = rr?.data?.topPages ?? [];
  const contact = pages.find((p) => p.path === "/contact" || p.path === "/contact/");
  const sc = searchConsole[0];
  const cur = sc?.data?.current;
  const prev = sc?.data?.previous;
  const maxClicks = Math.max(cur?.clicks ?? 0, prev?.clicks ?? 0, 1);
  return (
    <section id="growth" className="section">
      <p className="eyebrow">Digital Estate Pulse · distribution, conversion and effort</p>
      <h2>Did the work pay off?</h2>
      <p className="quiet">Read from VCoS’s cached GA4 and Search Console snapshots, not a live reporting feed. Each card shows its source, period and age.</p>
      <div className="navgrid">
        <a className="brand card" href="https://tonygreenberg.com/">Tony Greenberg</a>
        <a className="brand card" href="https://ramprate.com/">RampRate</a>
        <a className="brand card" href="https://impactsoul.is/">ImpactSoul</a>
      </div>
      <div className="mini" style={{ marginTop: 12 }}>
        {ANALYTICS_SITES.map((_, i) => <GaCard key={i} data={data} i={i} />)}
        <div className="card"><h3>ImpactSoul · GA4</h3><div className="kpi">No feed</div><div className="rail unknown" /><p className="quiet">Not zero traffic.</p></div>
      </div>
      <div className="card thin">
        <h3>Top pages · RampRate</h3>
        {pages.length ? (
          <ol>{pages.slice(0, 10).map((p) => <li key={p.path}><a href={`https://ramprate.com${p.path}`}>{p.path}</a> <b> · {n(p.pageviews)} views</b></li>)}</ol>
        ) : <p><NotMeasured /> No page rows in the snapshot.</p>}
        <p className="quiet snapshot-note">Page views are not reader intent or qualified leads.</p>
        {rr && <Meta feed={rr} period={periodLabel(rr, "yesterday")} />}
      </div>
      <div className="card thin">
        <h3>RampRate conversion chain</h3>
        <div className="trend">
          <div><span>Contact</span><div className={contact ? "rail" : "rail unknown"}>{contact && <span style={{ width: "100%" }} />}</div><strong>{contact ? `${n(contact.pageviews)} views` : "Not measured"}</strong></div>
          <div><span>Submitted</span><div className="rail unknown" /><strong>Unknown</strong></div>
          <div><span>Replied</span><div className="rail unknown" /><strong>Unknown</strong></div>
        </div>
        <p className="quiet" style={{ marginTop: 8 }}>Page views, not leads. First fix: prove one browser submit → CRM receipt → human reply; then join labor cost to qualified outcomes.</p>
        <a href={`${SLACK}p1796421850573419`}>Friday remedy and owner evidence</a>
      </div>
      <div className="card thin">
        <h3><a href="https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Framprate.com%2F">RampRate · Search Console</a></h3>
        {cur && prev ? (
          <>
            <div className="trend">
              <div><span>This week</span><div className="rail"><span style={{ width: `${(100 * cur.clicks) / maxClicks}%` }} /></div><strong>{n(cur.clicks)} clicks</strong></div>
              <div><span>Prior week</span><div className="rail"><span style={{ width: `${(100 * prev.clicks) / maxClicks}%` }} /></div><strong>{n(prev.clicks)} clicks</strong></div>
            </div>
            <p className="quiet">{n(cur.impressions)} vs {n(prev.impressions)} impressions; CTR {(cur.ctr * 100).toFixed(2)}% vs {(prev.ctr * 100).toFixed(2)}%. Average position {prev.position?.toFixed(1) ?? "n/a"} to {cur.position?.toFixed(1) ?? "n/a"}. Small counts: check query mix.</p>
          </>
        ) : <p><NotMeasured /> No cached snapshot yet.</p>}
        {sc && <Meta feed={sc} period={sc.data ? `${sc.data.from} to ${sc.data.to} vs the week before` : "n/a"} />}
      </div>
    </section>
  );
}

const usd = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const NEEDS_MONTH = "Not measured: needs a starting month";

/** Same badge as the other feeds, built from a Heartbeat metric (source QuickBooks). */
function FinanceMeta({ spend, period }: { spend: FinanceVR["spend"]; period?: string }) {
  const feed = { fetchedAt: spend.lastSync, data: spend.value };
  const badge = feedBadge(feed);
  return (
    <p className="feed-meta">
      <span>Source: QuickBooks (VCoS cache)</span>
      <span>Period: {period ?? periodLabel(feed, spend.period, Date.now(), spend.period)}</span>
      <span>Last sync: {spend.lastSync ? pt(spend.lastSync) : "never"}</span>
      <span className={`badge-${badge.state}`} data-state={badge.state}>{badge.text}</span>
    </p>
  );
}

export function Finance({ finance = null }: { finance?: FinanceVR | null }) {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const spend = finance?.spend;
  const cut = finance?.cut ?? null;
  const live = spend && spend.value !== null;
  const cutPeriod = cut ? `${monthLabel(cut.latest)} vs ${monthLabel(cut.baseline)}` : undefined;
  const notMeasured = finance ? NEEDS_MONTH : "Not measured · restricted";
  return (
    <section id="finance" className="finance-board" aria-labelledby="finance-title">
      <p className="eyebrow">Finance · outcome receipts</p>
      <h2 id="finance-title">What came back?</h2>
      <p className="quiet">Cash kept, hours returned, and software spend cut. Nothing is credited twice. {finance ? "Software figures are read from the cached QuickBooks sync; anything it cannot show is" : "Finance is restricted for your account: every figure below is"} <b>Not measured</b>.</p>
      <div className="card thin">
        <h3>Software spend</h3>
        {live ? (
          <>
            <p><strong>{usd(spend.value as number)}</strong> <span className="quiet">period total</span></p>
            {finance.topVendors.length > 0 && <p className="quiet">Top vendors: {finance.topVendors.slice(0, 3).map((v) => `${v.vendor} (${usd(v.total)})`).join(", ")}</p>}
            <FinanceMeta spend={spend} />
          </>
        ) : <p><NotMeasured>{finance ? "Not measured" : "Not measured · restricted"}</NotMeasured> {finance ? "No QuickBooks sync yet." : "Only people allowed on Heartbeat see QuickBooks figures."}</p>}
      </div>
      <div className="card thin">
        <h3>Reported cash exceptions</h3>
        <p><NotMeasured>Not measured · restricted</NotMeasured> Overdraft-fee waivers, funding transfers and the revised wire’s settlement are not verified in VCoS.</p>
        <a href={`${SLACK}p1796683029577009`}>Dec 7 finance exception</a> · <a href="https://qbo.intuit.com/">Open QuickBooks</a>
      </div>
      <div className="f-landmarks">
        <article className="f-card"><h3>Net cash saved / day</h3>{cut ? <><strong>{usd(cut.perDay)} / day <span className="quiet">{cut.label}</span></strong>{spend && <FinanceMeta spend={spend} period={cutPeriod} />}</> : <strong>{notMeasured}</strong>}<div className="f-unknown" aria-hidden="true" /><p className="f-note">{cut ? `Software spend only: ${monthLabel(cut.latest)} vs the previous full month, over the days in ${monthLabel(cut.latest)}. Fees and implementation cost are not in QuickBooks software accounts.` : "Matched bills, less fees and implementation cost."} Proposed target: $25/day.</p></article>
        <article className="f-card"><h3>Hours recaptured</h3><strong>Not measured</strong><div className="f-unknown" aria-hidden="true" /><p className="f-note">Net of setup, review and cleanup. Proposed CEO selling target: 1 hr/week.</p></article>
        <article className="f-card"><h3>Software spend cut</h3>{cut ? <><strong>{usd(cut.cut)}{cut.pct !== null ? ` (${(cut.pct * 100).toFixed(1)}%)` : ""} <span className="quiet">{cut.label}</span></strong>{spend && <FinanceMeta spend={spend} period={cutPeriod} />}</> : <strong>{notMeasured}</strong>}<div className="f-unknown" aria-hidden="true" /><p className="f-note">{cut ? `${monthLabel(cut.latest)}: ${usd(cut.latestTotal)}; baseline ${monthLabel(cut.baseline)}: ${usd(cut.baselineTotal)}. Negative means spend rose.` : "Same scope, before and after."} Proposed target: 15% lower monthly spend.</p></article>
      </div>
      <div className="f-source"><a href="/">VCoS source</a><a href="#sync">Live report gate</a></div>
      <details>
        <summary>See the seven-day chart layout</summary>
        <span className="f-pill">Layout only · no RampRate results</span>
        <div className="f-charts">
          <figure><figcaption>Net cash / day</figcaption><div className="f-bars" role="img" aria-label="Seven days, Monday to Sunday, not measured.">{days.map((d) => <div key={d}><i style={{ height: 3 }} /><span>{d}</span></div>)}</div></figure>
          <figure><figcaption>Net hours returned</figcaption><div className="f-bars" role="img" aria-label="Seven days, Monday to Sunday, not measured.">{days.map((d) => <div key={d}><i style={{ height: 3 }} /><span>{d}</span></div>)}</div></figure>
        </div>
        <p className="f-legend">Red: value lost. Green: value returned. Purple: above the daily target. Minimum bars mean not measured, not zero.</p>
      </details>
      <details>
        <summary>Calculate a before-and-after receipt</summary>
        <p className="f-note">Same period and scope. {SOON}: the calculator is not wired yet.</p>
        <div className="f-proof" id="finance-inputs">
          {["Prior software bill ($)", "New software bill ($)", "Change costs ($)", "Days in the period", "Gross hours returned", "Hours to implement and review"].map((l) => (
            <label key={l}>{l}<input disabled type="number" /></label>
          ))}
        </div>
        <div className="f-results" aria-live="polite"><div><strong>—</strong> net $/day</div><div><strong>—</strong> software cut</div><div><strong>—</strong> net hours</div></div>
        <p className="f-note">A lower software bill contributes to net cash. Don’t add the two. Hours aren’t cash or selling time without separate evidence.</p>
      </details>
    </section>
  );
}

export function Team() {
  return (
    <section id="team" className="section value-section">
      <p className="eyebrow">GemMark · Work outcomes, not personality</p>
      <h2>Show what got better.</h2>
      <p>Pick a person. See the result, its proof, and the next change worth making.</p>
      <TeamTabs />
      <div className="mini thin">
        <div className="card"><h3>Flow Circuit use</h3><div className="rail unknown" /><p className="quiet">Count evidenced role matches over eligible assignments. Don’t score mood or guess workload.</p><div className="sources"><a href="https://flow.tonygreenberg.com/">Framework</a><a href="https://study.flow.tonygreenberg.com">Study</a></div></div>
        <div className="card"><h3>Automation coverage</h3><div className="rail unknown" /><p className="quiet">Verified automated runs over eligible runs. Actual time saved net of retries and review.</p></div>
        <div className="card"><h3>Value Creation Quotient</h3><div className="rail unknown" /><p className="quiet">Verified benefit less loaded labor and direct cost, divided by that cost. Keep opportunity value separate. No cost or benefit evidence means no quotient.</p></div>
      </div>
      <details className="card thin" id="mark-method">
        <summary>How GemMark earns a score and a trend</summary>
        <p className="quiet" style={{ marginTop: ".7rem" }}><b>Proposed work rubric:</b> risk removed 30%, own time returned 15%, Tony’s selling time 25%, company value 20%, outside impact 10%. For each applicable lane, measure net outcome vs an agreed target (0–100 after harms). Mark not applicable before results, with a reason and reviewer. Never replace missing data with zero.</p>
        <p className="quiet"><b>Separate score from illumination:</b> illumination is verified applicable weight divided by eligible weight. Until all eligible lanes are verified, the result is unscored; show coverage and the receipts. Better/worse requires the same person, outcome definitions, target, cohort, period length and review status in both windows. This is a work-review aid, not a personnel rating.</p>
      </details>
    </section>
  );
}

export function Travel() {
  return (
    <aside>
      <section id="travel" className="screen">
        <div>
          <p className="eyebrow">Travel desk · schedule only</p>
          <h2><NotMeasured /></h2>
          <div className="flight"><b>FLL</b><svg viewBox="0 0 180 28" aria-hidden="true"><path d="M5 14h160m-18-8 18 8-18 8" fill="none" stroke="#3b265f" strokeWidth="2" strokeDasharray="5 3" /><circle cx="5" cy="14" r="4" fill="#3b265f" /></svg><b>LAX</b></div>
          <p><b>Flight times</b> · <NotMeasured /></p>
          <p className="quiet">VCoS has no travel feed. Schedule, live gate, ETA, seats, fare and data uptime are not verified.</p>
          <div className="step"><strong>Before</strong><span><NotMeasured /></span></div>
          <div className="step"><strong>After</strong><span><NotMeasured /></span></div>
          <div className="step"><strong>After</strong><span><NotMeasured /></span></div>
          <p className="quiet">Alternates are schedules only. Recheck on delay, cancellation, or a new airport buffer risk.</p>
          <div className="sources"><a href="https://tony-master-travel-portal.vercel.app/">Travel Desk</a><a href="https://www.jetblue.com/flight-tracker-and-status">JetBlue status</a><a href="https://flighty.com/">Flighty</a></div>
        </div>
      </section>
      <section className="screen">
        <div>
          <p className="eyebrow">Outcomes · hours and value</p>
          <h3>Detect → resolve → verify → return time</h3>
          <p>Count a recovery only after the acceptance test passes and is linked. Show the number needing intervention against all eligible cases.</p>
          <p className="quiet">CTA worked only when a verified downstream outcome justifies its acquisition cost. An example with no verified outcome stays unproven; zero tracked conversions counts only if tracking itself passed.</p>
          <p className="quiet">Cost = logged effort × approved loaded rate + direct spend. GemSpark net realized value = verified benefit less cost; modeled opportunity value sits apart. No rate, labor record or baseline means no dollar score.</p>
          <div className="metric"><div className="value-line"><strong>Hourly check runtime</strong><span className="ungraded">Not measured</span></div><div className="rail unknown" /><p className="quiet">Owner-reported change, not CEO minutes saved.</p></div>
          <div className="sources"><a href={`${SLACK}p1796421850650079`}>Chit’s before/after</a></div>
        </div>
      </section>
      <section className="screen">
        <div>
          <p className="eyebrow">Self-healing · recommended thresholds</p>
          <h3>Fix silently; escalate once.</h3>
          <ol className="gates">
            <li>Retry a failed read once and deduplicate by incident.</li>
            <li>Open an owner task for repeated failure with logs and a next check.</li>
            <li>Auto-run known reversible fixes only after owner approval, with verification and rollback.</li>
            <li>Alert Tony only for material impact, a breached deadline or a decision only he can make.</li>
          </ol>
          <details><summary>Copy for Claude Code or the manual</summary><CopyBrief text={BRIEF} /></details>
        </div>
      </section>
    </aside>
  );
}

export function Evidence() {
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.now() - (i + 1) * 864e5).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric" }),
  );
  return (
    <section id="evidence" className="section">
      <p className="eyebrow">Chronological evidence · direct links</p>
      <h2>Seven days, seven receipts.</h2>
      <div className="archive" id="archive">
        {days.map((d) => <span key={d} className="card quiet">{d} · <NotMeasured>No receipt linked</NotMeasured></span>)}
      </div>
      <div className="sources thin">
        <a href={`${SLACK}p1796450664888999`}>Sam’s hours evidence</a>
        <a href={`${SLACK}p1796421850573419`}>Chit’s dependencies</a>
        <a href="https://app.netlify.com/sites/ramprate/deploys">Netlify deploys</a>
      </div>
    </section>
  );
}

export function Corrections() {
  return (
    <section className="section" id="corrections">
      <p className="eyebrow">Owner review</p>
      <h2>Correct without losing the source.</h2>
      <form id="correction-form" className="card">
        <label htmlFor="correction-note"><b>Write the correction and the evidence it points to.</b></label>
        <p className="quiet">Do not enter account numbers, payroll details, or credentials.</p>
        <textarea id="correction-note" rows={3} maxLength={1200} disabled style={{ width: "100%", font: "inherit", padding: ".5rem", border: "1px solid var(--line)", borderRadius: 6 }} />
        <button type="button" disabled>Save private note</button>
        <p className="quiet" id="correction-status" role="status">{SOON}. Not wired yet: nothing is saved.</p>
      </form>
    </section>
  );
}
