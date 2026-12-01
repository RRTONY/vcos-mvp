"use client";
// The next meeting (server's view, lib/cycle.ts), the signed-in person's
// check-in for it, and (admins) everyone's. Darryl's handoff, phase 4.
import { useCallback, useEffect, useState } from "react";
import type { MeetingRef } from "@/lib/cycle";

export interface CheckinRow {
  meetingId: string;
  userKey: string;
  name: string;
  status: "asked" | "none" | "not yet";
  source?: string | null;
  count: number;
  at?: number | null;
}

export function useCheckins() {
  const [meeting, setMeeting] = useState<MeetingRef | null>(null);
  const [mine, setMine] = useState<CheckinRow | null>(null);
  const [all, setAll] = useState<CheckinRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [inRoster, setInRoster] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/briefing/checkins", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { meeting: MeetingRef; mine: CheckinRow | null; all?: CheckinRow[]; inRoster?: boolean };
      setMeeting(d.meeting);
      setMine(d.mine);
      setAll(d.all ?? null);
      setInRoster(!!d.inRoster);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** "I have no questions this time." Returns an error message, or null when saved. */
  const sayNone = useCallback(
    async (source: "questions-page" | "dashboard-banner" | "report" | "wednesday-modal"): Promise<string | null> => {
      const res = await fetch("/api/briefing/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "none", source }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return json.error ?? "Not saved, try again";
      setMine(json.mine ?? null);
      refresh();
      return null;
    },
    [refresh],
  );

  /** True once the person has asked a question or said they have none for the next meeting. */
  const answered = !!mine && mine.status !== "not yet";
  return { meeting, mine, all, failed, inRoster, answered, refresh, sayNone };
}
