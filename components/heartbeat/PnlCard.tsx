import type { Metric } from "@/lib/heartbeat/freshness";
import MetricCard from "./MetricCard";

export default function PnlCard({ metric }: { metric: Metric }) {
  return <MetricCard title="P&L (net income)" metric={metric} />;
}
