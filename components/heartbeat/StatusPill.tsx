import { freshness, type Metric } from "@/lib/heartbeat/freshness";

export default function StatusPill({ m }: { m: Metric }) {
  const f = freshness(m);
  if (f === "Stale") return <span className="pill amber">Stale</span>;
  if (f === "Fresh") return <span className="pill green">Fresh</span>;
  return <span className="pill slate">Not measured</span>;
}
