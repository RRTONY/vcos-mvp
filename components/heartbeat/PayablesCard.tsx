import type { Metric } from "@/lib/heartbeat/freshness";
import MetricCard from "./MetricCard";

export default function PayablesCard({ metric }: { metric: Metric }) {
  return <MetricCard title="Payables" metric={metric} />;
}
