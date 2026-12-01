"use client";

// "Do you have any questions for Tony?" (Darryl's handoff, phase 5; docs/01 §5-6,
// wording from docs/05). Two forms:
//   variant="report"    card on the weekly-report success screen (Monday meeting)
//   variant="wednesday" pop-up on app open (Thursday meeting); only answering
//                       closes it, plus an admin-only Skip that records nothing.
// "No questions" writes a check-in; "Yes" opens the Questions tab, where
// sending a question records "asked".
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FiCheck } from "react-icons/fi";
import Spinner from "@/components/Spinner";
import { meetingLabel, type MeetingRef } from "@/lib/cycle";
import type { useCheckins } from "@/hooks/useCheckins";

export default function QuestionPrompt({
  variant,
  meeting,
  checkins,
  weekLabel,
  isAdmin,
  onDone,
}: {
  variant: "report" | "wednesday";
  meeting: MeetingRef;
  checkins: ReturnType<typeof useCheckins>;
  weekLabel?: string;
  isAdmin?: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const firstBtn = useRef<HTMLButtonElement>(null);
  const label = meetingLabel(meeting);
  const wed = variant === "wednesday";

  useEffect(() => {
    if (wed) firstBtn.current?.focus();
  }, [wed]);

  async function none() {
    setBusy(true);
    setErr("");
    const e = await checkins.sayNone(wed ? "wednesday-modal" : "report");
    setBusy(false);
    if (e) setErr("That didn't save. Try again.");
    else onDone?.();
  }
  function ask() {
    router.push("/command-centre/questions");
    onDone?.();
  }

  const card = (
    <div
      className={`bg-white rounded-2xl border border-[#E4E7EC] p-6 sm:p-8 ${wed ? "w-full max-w-[560px] shadow-2xl" : "max-w-[680px]"}`}
      role={wed ? "dialog" : undefined}
      aria-modal={wed ? true : undefined}
      aria-labelledby="qp-title"
    >
      {!wed && (
        <div className="flex items-center gap-3.5 mb-5">
          <div className="w-11 h-11 rounded-full bg-[#ECFDF3] grid place-items-center flex-none">
            <FiCheck aria-hidden="true" className="w-6 h-6 text-[#05603A]" />
          </div>
          <div>
            <h1 className="m-0 text-[22px] font-extrabold">Report submitted, thank you</h1>
            {weekLabel && <span className="text-sm text-[#475467]">Week of {weekLabel}</span>}
          </div>
        </div>
      )}
      <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#0E5B6A]">
        {wed ? "Wednesday check-in · before Thursday's team meeting" : "Before Monday's team meeting"}
      </span>
      <h2 id="qp-title" className="mt-2 mb-2 text-[22px] font-extrabold">
        Do you have any questions for Tony?
      </h2>
      <p className="m-0 text-sm leading-relaxed text-[#475467]">
        {wed
          ? `Anything you ask now goes on the ${label} list, and Tony can answer before the meeting or in it. It takes a few seconds and you only see this once per meeting.`
          : `Questions are open any time in the Command Centre. Anything you ask now goes on the ${label} list, and Tony can answer before the meeting or in it.`}
      </p>
      <div className="flex flex-wrap gap-3 my-5">
        <button
          ref={firstBtn}
          type="button"
          onClick={ask}
          disabled={busy}
          className="ad-btn primary !bg-[#0E5B6A] !border-[#0E5B6A] hover:!bg-[#0B3F4A]"
        >
          Yes, ask a question
        </button>
        <button type="button" onClick={none} disabled={busy} className="ad-btn bg-white">
          {busy ? <Spinner label="Saving" /> : wed ? "No questions this time" : "No questions this week"}
        </button>
        {wed && isAdmin && (
          <button type="button" onClick={() => onDone?.()} className="text-[13px] text-[#475467] underline px-2">
            Skip (admin)
          </button>
        )}
      </div>
      <div className="rounded-xl bg-[#F2F4F7] px-3.5 py-3 text-[13px] leading-snug text-[#475467]">
        {wed
          ? "Either answer clears this and stops today's Slack nudge. You can still add a question later from Command Centre."
          : "Choosing either one tells VCoS you've been asked, so you won't get the Sunday and Monday reminders this week. You can still add a question later."}
      </div>
      {err && (
        <p role="alert" className="mt-3 mb-0 text-[13px] text-[#B42318]">
          {err}
        </p>
      )}
    </div>
  );

  return wed ? (
    <div className="fixed inset-0 z-[60] bg-[#0F1B3D]/55 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto">{card}</div>
  ) : (
    card
  );
}
