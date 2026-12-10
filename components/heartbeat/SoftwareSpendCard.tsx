import type { Metric } from "@/lib/heartbeat/freshness";
import MetricCard from "./MetricCard";

export default function SoftwareSpendCard({ metric, detail }: { metric: Metric; detail?: string }) {
  return <MetricCard title="Software spend" metric={metric} detail={detail} />;
}
