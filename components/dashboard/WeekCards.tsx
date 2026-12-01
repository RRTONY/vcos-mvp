"use client";

// Three Dashboard cards from Darryl's handoff (docs/01 §2, item 5):
// Overdue by owner, Coming up (next 7 days, PT) and Connected systems.
// All live: ClickUp snapshot per person, the PT calendar, and the API cache
// timestamps from /api/cache-health.
import Link from "next/link";
import { useEffect, useState } from "react";
import Spinner from "@/components/Spinner";
import { parseWeekStart, todayPT } from "@/lib/week-utils";
import type { ClickUpData } from "@/lib/types";
import { statsFor, type DashMember } from "./types";

export function OverdueByOwner({ members, clickup, loading }: { members: DashMember[]; clickup: ClickUpData | null; loading: boolean }) {
  const rows = members
    .map((m) => ({ name: m.name, s: statsFor(clickup, m.cuKey) }))
    .filter((r) => (r.s?.overdue ?? 0) > 0)
    .sort((a, b) => (b.s!.overdue - a.s!.overdue) || a.name.localeCompare(b.name));
  return (
    <section className="ad-card flex-[1_1_280px] px-5 sm:px-6 py-5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="m-0 text-lg font-extrabold">Overdue by owner</h2>
        <Link href="/team" className="text-[13px] font-semibold text-[#3730A3] hover:underline">Team</Link>
      </div>
      {loading && !clickup ? (
        <Spinner label="Loading tasks" />
      ) : rows.length === 0 ? (
        <p className="m-0 text-[13px] text-[#475467]">Nobody has overdue tasks.</p>
      ) : (
        <ul className="m-0 p-0 list-none">
          {rows.slice(0, 4).map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-3 py-2 border-b border-[#EEF0F4] last:border-0">
              <span className="text-sm font-semibold truncate">{r.name}</span>
              <span className={`ad-pill ${r.s!.overdue >= 5 ? "red" : "amber"}`}>
                {r.s!.overdue} overdue of {r.s!.total}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 4 && <p className="m-0 mt-2 text-xs text-[#475467]">+{rows.length - 4} more people with overdue tasks</p>}
    </section>
  );
}

/** Next 7 days in Pacific Time: weekly reports due Friday, team meetings Monday and Thursday. */
export function comingUp(today = todayPT()): { iso: string; label: string; what: string }[] {
  const start = parseWeekStart(today).getTime();
  const out: { iso: string; label: string; what: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start + i * 864e5);
    const iso = d.toISOString().slice(0, 10);
    const wd = d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" });
    const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
    if (wd === "Monday") out.push({ iso, label, what: "Monday team meeting" });
    if (wd === "Thursday") out.push({ iso, label, what: "Thursday team meeting" });
    if (wd === "Friday") out.push({ iso, label, what: "Weekly reports due, end of day PT" });
  }
  return out;
}

export function ComingUp() {
  const items = comingUp();
  return (
    <section className="ad-card flex-[1_1_280px] px-5 sm:px-6 py-5">
      <h2 className="m-0 mb-2 text-lg font-extrabold">Coming up</h2>
      <p className="m-0 mb-2 text-xs text-[#475467]">Next 7 days, Pacific Time</p>
      <ul className="m-0 p-0 list-none">
        {items.map((it) => (
          <li key={it.iso + it.what} className="flex items-center gap-3 py-2 border-b border-[#EEF0F4] last:border-0">
            <span className="ad-pill gray min-w-[86px] justify-center">{it.label}</span>
            <span className="text-sm">{it.what}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface HealthRow {
  source: string;
  label: string;
  fetched_at: string | null;
  age_minutes: number | null;
  health: "ok" | "stale" | "dead" | "never" | "circuit_open";
}
const SHOWN = ["clickup", "webwork", "slack", "analytics"];

function ago(min: number | null) {
  if (min == null) return "never synced";
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 48 * 60) return `${Math.round(min / 60)} h ago`;
  return `${Math.round(min / 1440)} days ago`;
}

export function ConnectedSystems() {
  const [rows, setRows] = useState<HealthRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/cache-health?include=analytics", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { health: HealthRow[] }) => setRows(d.health.filter((h) => SHOWN.includes(h.source))))
      .catch(() => setFailed(true));
  }, []);
  return (
    <section className="ad-card flex-[1_1_280px] px-5 sm:px-6 py-5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="m-0 text-lg font-extrabold">Connected systems</h2>
        <Link href="/systems" className="text-[13px] font-semibold text-[#3730A3] hover:underline">Systems</Link>
      </div>
      {failed ? (
        <p className="m-0 text-[13px] text-[#475467]">Sync status could not load.</p>
      ) : !rows ? (
        <Spinner label="Checking systems" />
      ) : (
        <ul className="m-0 p-0 list-none">
          {SHOWN.map((key) => rows.find((r) => r.source === key)).filter(Boolean).map((r) => {
            const fresh = r!.health === "ok";
            return (
              <li key={r!.source} className="flex items-center justify-between gap-3 py-2 border-b border-[#EEF0F4] last:border-0">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden="true" className={`inline-block w-2.5 h-2.5 rounded-full ${fresh ? "bg-[#12B76A]" : "bg-[#F79009]"}`} />
                  {r!.label}
                </span>
                <span className="text-[13px] text-[#475467]">
                  <span className="sr-only">{fresh ? "Fresh, " : "Stale, "}</span>
                  {ago(r!.age_minutes)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
