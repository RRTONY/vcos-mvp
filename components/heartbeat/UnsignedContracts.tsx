import type { ContractsState } from "@/lib/heartbeat/contracts";
import HeartbeatCard from "./HeartbeatCard";

/** Unsigned contracts, shown first on Heartbeat. Honest empty state until a source is connected. */
export default function UnsignedContracts({ state }: { state: ContractsState }) {
  if (!state.connected) {
    return (
      <div className="mb-4">
        <HeartbeatCard title="Unsigned contracts" pill={<span className="pill slate">Not connected</span>}>
          <p className="text-sm text-ink3">
            No contracts source is connected yet, so nothing is shown here. Rows appear once a signing or CRM feed is wired in.
          </p>
        </HeartbeatCard>
      </div>
    );
  }
  return (
    <div className="mb-4">
      <HeartbeatCard title="Unsigned contracts" pill={<span className="pill slate">{state.rows.length} open</span>}>
        {state.rows.length === 0 ? (
          <p className="text-sm text-ink3">No unsigned contracts right now.</p>
        ) : (
          <ul className="text-sm text-ink flex flex-col gap-2">
            {state.rows.map((r) => (
              <li key={r.id} className="break-words">{r.name} · sent {r.sentOn} · {r.owner}</li>
            ))}
          </ul>
        )}
      </HeartbeatCard>
    </div>
  );
}
