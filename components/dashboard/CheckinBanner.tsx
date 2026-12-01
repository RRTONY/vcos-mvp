"use client";

// Non-blocking banner at the top of the Dashboard during the Wednesday check-in
// window for the Thursday meeting, until the person answers (Darryl's handoff,
// phase 5, docs/01 §6). Only for people on the check-in roster.
import Link from "next/link";
import { useState } from "react";
import Spinner from "@/components/Spinner";
import { useCheckins } from "@/hooks/useCheckins";
import { meetingLabel, promptMode } from "@/lib/cycle";

export default function CheckinBanner() {
  const checkins = useCheckins();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const m = checkins.meeting;
  if (!m || !checkins.inRoster) return null;
  if (promptMode({ meeting: m, hasCheckin: checkins.answered }) !== "wednesday") return null;
  return (
    <section
      aria-label="Questions for Tony check-in"
      className="mb-6 rounded-2xl border border-[#0E5B6A]/30 bg-[#EEF7F8] px-4 sm:px-5 py-3.5 flex flex-wrap items-center gap-3"
    >
      <p className="m-0 flex-[1_1_300px] text-sm">
        <b>Any questions for Tony before {meetingLabel(m)}?</b> Ask one, or tell us you have none.
        {err && <span className="block text-[#B42318]">{err}</span>}
      </p>
      <Link href="/command-centre/questions" className="ad-btn primary !bg-[#0E5B6A] !border-[#0E5B6A] hover:!bg-[#0B3F4A]">
        Ask a question
      </Link>
      <button
        type="button"
        disabled={busy}
        className="ad-btn bg-white"
        onClick={async () => {
          setBusy(true);
          setErr(await checkins.sayNone("dashboard-banner"));
          setBusy(false);
        }}
      >
        {busy ? <Spinner label="Saving" /> : "No questions this time"}
      </button>
    </section>
  );
}
