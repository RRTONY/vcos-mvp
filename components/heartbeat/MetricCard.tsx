import type { Metric } from "@/lib/heartbeat/freshness";
import CardMeta from "./CardMeta";
import HeartbeatCard from "./HeartbeatCard";
import StatusPill from "./StatusPill";

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Shared body of the five QuickBooks cards. */
export default function MetricCard({ title, metric, detail }: { title: string; metric: Metric; detail?: string }) {
  return (
    <HeartbeatCard title={title} pill={<StatusPill m={metric} />}>
      {metric.value === null ? (
        <p className="text-3xl font-extrabold text-ink3" aria-label="No value yet">
          &mdash;
        </p>
      ) : (
        <p className="text-3xl font-extrabold text-ink">{usd(metric.value)}</p>
      )}
      {detail && <p className="text-xs text-ink3 mt-1">{detail}</p>}
      <CardMeta m={metric} />
    </HeartbeatCard>
  );
}
