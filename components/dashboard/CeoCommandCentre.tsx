"use client";

// "CEO Command Centre" block on the Dashboard (Darryl's handoff, docs/01 §2,
// design board 1). Teal outline, live data from /api/briefing/overview: the
// counts and the top 4 entries / unanswered emails of the record the Command
// Centre opens by default. "I have no questions" records a check-in for the
// next meeting (phase 4); it shows during the reminder window until answered.
import Link from "next/link";
import { useEffect, useState } from "react";
import Spinner from "@/components/Spinner";
import { HEALTH, fmtDay } from "@/lib/briefing-view";
import type { BriefingOverview } from "@/lib/briefing-overview";
import { useCheckins } from "@/hooks/useCheckins";
import { meetingLabel, showDashboardStrip } from "@/lib/cycle";

const PILL: Record<string, string> = {
  noresponse: "red",
  stuck: "amber",
  decision: "blue",
  moving: "green",
  quiet: "gray",
};

export default function CeoCommandCentre() {
  const [ov, setOv] = useState<BriefingOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const checkins = useCheckins();
  const [saying, setSaying] = useState(false);
  const [noneErr, setNoneErr] = useState<string | null>(null);
  const answered = checkins.mine && checkins.mine.status !== "not yet" ? checkins.mine : null;

  useEffect(() => {
    fetch("/api/briefing/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: BriefingOverview) => setOv(d))
      .catch(() => setFailed(true));
  }, []);

  const meeting = ov?.meeting;
  const day = meeting?.kind === "Monday" ? "Monday's" : meeting?.kind === "Thursday" ? "Thursday's" : "the next";
  const c = ov?.counts;
  const tiles: [string, number | undefined, string][] = [
    ["Clients and relationships", c?.total, "text-[#101828]"],
    ["Moving", c?.moving, "text-[#05603A]"],
    ["Stuck", c?.stuck, "text-[#93370D]"],
    ["Not responded", c?.noresponse, "text-[#B42318]"],
    ["Need Tony's decision", c?.decision, "text-[#1849A9]"],
  ];

  return (
    <section aria-label="CEO Command Centre" className="ad-card border-2 border-[#0E5B6A] p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#0E5B6A]">CEO Command Centre</div>
          <h2 className="m-0 mt-1 text-lg font-extrabold">
            Clients and relationships, ahead of {day} team meeting
          </h2>
          {meeting && (
            <p className="m-0 mt-0.5 text-[13px] text-[#475467]">
              {meeting.title || "Team meeting"} · {fmtDay(meeting.date ?? meeting.id)}
              {meeting.periodStart && meeting.periodEnd
                ? ` · covers ${fmtDay(meeting.periodStart)} to ${fmtDay(meeting.periodEnd)}`
                : ""}
            </p>
          )}
        </div>
        <Link href="/command-centre/overview" className="ad-btn primary !bg-[#0E5B6A] !border-[#0E5B6A] hover:!bg-[#0B3F4A]">
          Open Command Centre
        </Link>
      </div>

      <div className="rounded-xl bg-[#EEF7F8] px-4 py-3.5 flex flex-wrap items-center gap-4">
        <div className="flex-[1_1_320px] min-w-0">
          <div className="text-sm font-bold">Questions for Tony are open</div>
          <div className="text-[13px] text-[#475467] leading-snug">
            {checkins.meeting ? `For the ${meetingLabel(checkins.meeting)} team meeting. ` : ""}
            {c ? `${c.openQuestions} question${c.openQuestions === 1 ? "" : "s"} waiting for Tony. ` : ""}
            {answered
              ? answered.status === "asked"
                ? "You've asked a question. You can add another any time."
                : "You've said you have no questions. You can still add one any time."
              : checkins.meeting
                ? "You haven't asked a question or said you have none yet."
                : ""}
            {noneErr && <span className="block text-[#B42318]">{noneErr}</span>}
          </div>
        </div>
        <Link href="/command-centre/questions" className="ad-btn primary !bg-[#0E5B6A] !border-[#0E5B6A] hover:!bg-[#0B3F4A]">
          Ask Tony a question
        </Link>
        {!answered && checkins.meeting && showDashboardStrip(checkins.meeting, false) && (
          <button
            type="button"
            disabled={saying}
            className="ad-btn bg-white"
            onClick={async () => {
              setSaying(true);
              setNoneErr(await checkins.sayNone("dashboard-banner"));
              setSaying(false);
            }}
          >
            {saying ? <Spinner label="Saving" /> : "I have no questions"}
          </button>
        )}
      </div>

      {!ov && !failed ? (
        <div className="py-6 flex justify-center text-sm text-[#475467]">
          <Spinner label="Loading the Command Centre" />
        </div>
      ) : failed || !c ? (
        <p className="m-0 text-sm text-[#475467]">
          The Command Centre figures could not load right now. <Link href="/command-centre/overview" className="underline">Open the Command Centre</Link> instead.
        </p>
      ) : c.total === 0 ? (
        <p className="m-0 text-sm text-[#475467]">No meeting record yet.</p>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
            {tiles.map(([label, n, color]) => (
              <div key={label} className="rounded-2xl border border-[#E4E7EC] px-4 py-3.5 min-w-0">
                <span className="text-[13px] text-[#475467]">{label}</span>
                <div className={`text-[30px] font-extrabold leading-tight tabular-nums mt-1 ${color}`}>{n ?? 0}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-6 items-start">
            <div className="flex-[1_1_420px] min-w-0">
              <ListHead title="Highest priority" href="/command-centre/overview" link={`See all ${c.total}`} />
              {ov!.topPriority.map((e) => (
                <Row
                  key={e.id}
                  title={e.name}
                  sub={[e.headline, e.owner && `Owner: ${e.owner}`].filter(Boolean).join(" · ")}
                  pill={HEALTH[e.health]?.label ?? e.health}
                  color={PILL[e.health] ?? "gray"}
                />
              ))}
            </div>
            <div className="flex-[1_1_340px] min-w-0">
              <ListHead title="Emails nobody has answered" href="/command-centre/email-audit" link="Open email audit" />
              {ov!.unanswered.length === 0 ? (
                <p className="m-0 py-3 text-sm text-[#475467]">None right now.</p>
              ) : (
                ov!.unanswered.map((r) => (
                  <Row
                    key={r.id}
                    title={r.party}
                    sub={[r.subject, r.owner].filter(Boolean).join(" · ")}
                    pill={r.ageDays == null ? "No reply" : `${r.ageDays} day${r.ageDays === 1 ? "" : "s"}`}
                    color={r.ageDays != null && r.ageDays > 5 ? "red" : "amber"}
                  />
                ))
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function ListHead({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#E4E7EC] pb-1.5">
      <h3 className="m-0 text-[15px] font-extrabold">{title}</h3>
      <Link href={href} className="text-[13px] font-semibold text-[#0E5B6A] hover:underline">
        {link}
      </Link>
    </div>
  );
}

function Row({ title, sub, pill, color }: { title: string; sub: string; pill: string; color: string }) {
  return (
    <div className="flex justify-between gap-3 py-2.5 border-b border-[#EEF0F4]">
      <div className="min-w-0">
        <div className="text-sm font-semibold truncate">{title}</div>
        {sub && <div className="text-[13px] text-[#475467] line-clamp-2">{sub}</div>}
      </div>
      <span className={`ad-pill ${color} self-start`}>{pill}</span>
    </div>
  );
}
