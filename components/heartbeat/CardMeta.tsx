import type { Metric } from "@/lib/heartbeat/freshness";

export default function CardMeta({ m }: { m: Metric }) {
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
