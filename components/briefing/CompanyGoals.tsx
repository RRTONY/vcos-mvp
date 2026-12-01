"use client";

// Company goals card on Command Centre > Overview (moved from the Dashboard,
// Darryl's handoff docs/01 §3). One tile per goal with an On track / Watch /
// Behind pill (same thresholds as OkrProgress). Same data and editing as
// before: /api/okrs, and the owner can still update a goal here.
import { useEffect, useState } from "react";
import Spinner from "@/components/Spinner";
import OkrProgress, { okrStatus, type OKR } from "@/components/OkrProgress";
import { useMe } from "@/hooks/useMe";

export default function CompanyGoals() {
  const { isOwner } = useMe();
  const [okrs, setOkrs] = useState<OKR[] | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetch("/api/okrs", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: OKR[]) => setOkrs(Array.isArray(d) ? d : []))
      .catch(() => setOkrs([]));
  }, []);

  async function save(id: string, pct: number, note: string) {
    const res = await fetch("/api/okrs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, pct, note }),
    });
    if (!res.ok) return false;
    const updated = await res.json();
    setOkrs((prev) => (prev ?? []).map((o) => (o.id === id ? { ...o, ...updated } : o)));
    return true;
  }

  const needAttention = (okrs ?? []).filter((o) => o.pct < 70).length;

  return (
    <section className="panel mb-8" aria-label="Company goals">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="panel-title">Company goals</h2>
          {okrs && okrs.length > 0 && (
            <p className="text-sm text-ink3 m-0">
              {needAttention} of {okrs.length} are behind or need watching.
            </p>
          )}
        </div>
        {isOwner && okrs && okrs.length > 0 && (
          <button type="button" className="btn-secondary" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
            {editing ? "Done" : "Update goals"}
          </button>
        )}
      </div>
      {!okrs ? (
        <Spinner label="Loading company goals" />
      ) : okrs.length === 0 ? (
        <p className="text-sm text-ink3">No company goals set yet.</p>
      ) : editing ? (
        <OkrProgress okrs={okrs} canEdit onSave={save} />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(170px, 100%), 1fr))" }}>
          {okrs.map((o) => {
            const s = okrStatus(o.pct);
            return (
              <div key={o.id} className="rounded-2xl border border-sand4 bg-white px-4 py-3.5 min-w-0" title={o.note || undefined}>
                <span className="text-sm text-ink3">{o.label}</span>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className={`pill ${s.pill}`}>{s.label}</span>
                  <span className="text-xs text-ink3 tabular-nums">{o.pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
