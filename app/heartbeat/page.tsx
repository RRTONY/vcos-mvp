import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { freshness, type Metric } from "@/lib/heartbeat/freshness";
import { readHeartbeat } from "@/lib/heartbeat/read";

export const dynamic = "force-dynamic";

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function Status({ m }: { m: Metric }) {
  const f = freshness(m);
  if (f === "Stale") return <span className="pill amber">Stale</span>;
  if (f === "Fresh") return <span className="pill green">Fresh</span>;
  return <span className="pill slate">Not measured</span>;
}

function Meta({ m }: { m: Metric }) {
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-ink3">
      <dt className="font-bold">Source</dt>
      <dd>{m.source}</dd>
      <dt className="font-bold">Period</dt>
      <dd>{m.period}</dd>
      <dt className="font-bold">Last sync</dt>
      <dd>{m.lastSync ? new Date(m.lastSync).toLocaleString("en-US", { timeZone: "America/Los_Angeles" }) + " PT" : "Never"}</dd>
    </dl>
  );
}

export default async function HeartbeatPage() {
  const h = headers();
  if (!canSeeHeartbeat(h.get("x-user"), h.get("x-role"))) redirect("/");
  const view = await readHeartbeat();

  return (
    <div className="pt-4">
      <h1 className="font-display text-2xl font-extrabold text-ink">Heartbeat</h1>
      <p className="text-sm text-ink3 mt-1 mb-5">
        Finance at a glance. Read only from QuickBooks. A figure shows Not measured until it has been synced.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {view.cards.map((c) => (
          <section key={c.key} className="card !mb-0" aria-label={c.title}>
            <div className="card-hd">
              <h2 className="card-ti">{c.title}</h2>
              <Status m={c.metric} />
            </div>
            <div className="card-body">
              <p className="text-3xl font-extrabold text-ink">
                {c.metric.value === null ? "Not measured" : usd(c.metric.value)}
              </p>
              {c.detail && <p className="text-xs text-ink3 mt-1">{c.detail}</p>}
              <Meta m={c.metric} />
            </div>
          </section>
        ))}
        {view.placeholders.map((p) => (
          <section key={p.key} className="card !mb-0" aria-label={p.title}>
            <div className="card-hd">
              <h2 className="card-ti">{p.title}</h2>
              <span className="pill slate">Not measured</span>
            </div>
            <div className="card-body">
              <p className="text-3xl font-extrabold text-ink">Not measured</p>
              <Meta m={{ value: null, source: p.source, period: "-", lastSync: null }} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
