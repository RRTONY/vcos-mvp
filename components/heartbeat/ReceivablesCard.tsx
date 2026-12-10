import type { Metric } from "@/lib/heartbeat/freshness";
import MetricCard from "./MetricCard";

export default function ReceivablesCard({ metric }: { metric: Metric }) {
  return <MetricCard title="Receivables" metric={metric} />;
}
