import type { Metric } from "@/lib/heartbeat/freshness";
import MetricCard from "./MetricCard";

export default function CashCard({ metric }: { metric: Metric }) {
  return <MetricCard title="Cash" metric={metric} />;
}
