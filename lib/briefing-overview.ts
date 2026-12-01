// Summary of the current Command Centre record for the Dashboard's
// "CEO Command Centre" block and the Command Centre tab badges
// (Darryl's handoff, docs/03 "GET /api/briefing/overview"), so the Dashboard
// doesn't download whole collections. Uses the same view rules as the
// Command Centre page (lib/briefing-view.ts) so the numbers always match it.
import { listDocs, type BriefingDoc } from "./briefing";
import { currentNextMeeting } from "./checkins";
import type { MeetingRef } from "./cycle";
import {
  byEntryRank,
  openQuestionsUpTo,
  headlineOf,
  healthOf,
  urgencyOf,
  type BAudit,
  type BEntry,
  type BMeeting,
  type BQuestion,
  type Health,
} from "./briefing-view";

export interface BriefingOverview {
  meetingId: string | null;
  /** The meeting new questions go to (lib/cycle.ts); not necessarily a record yet. */
  nextMeeting: MeetingRef | null;
  meeting: Pick<BMeeting, "id" | "date" | "title" | "kind" | "periodStart" | "periodEnd" | "preparedAt"> | null;
  counts: {
    total: number;
    moving: number;
    stuck: number;
    noresponse: number;
    decision: number;
    quiet: number;
    emailsNoReply: number;
    emailsLate: number;
    openQuestions: number;
  };
  topPriority: { id: string; name: string; headline: string; health: Health; urgency: string; owner: string }[];
  unanswered: { id: string; party: string; subject: string; owner: string; ageDays: number | null }[];
}

const rows = <T,>(docs: BriefingDoc[]) => docs.map((d) => ({ ...(d.data as object), id: d.id }) as T);

/** The record the Command Centre page opens by default: the newest meeting by date. */
export function newestMeeting(meetings: BMeeting[]): BMeeting | null {
  return [...meetings].sort((a, b) => String(b.date ?? b.id).localeCompare(String(a.date ?? a.id)))[0] ?? null;
}

export function summarise(
  meeting: BMeeting | null,
  entries: BEntry[],
  audit: BAudit[],
  questions: BQuestion[],
  next: MeetingRef | null = null,
): BriefingOverview {
  const counts: BriefingOverview["counts"] = {
    total: entries.length,
    moving: 0,
    stuck: 0,
    noresponse: 0,
    decision: 0,
    quiet: 0,
    emailsNoReply: audit.filter((a) => a.status === "noreply").length,
    emailsLate: audit.filter((a) => a.status === "late").length,
    // Waiting for Tony as of the next meeting, carried over from earlier ones too (phase 4).
    openQuestions: next ? openQuestionsUpTo(questions, next.id).length : 0,
  };
  for (const e of entries) counts[healthOf(e)]++;

  const age = (a: BAudit) => {
    const n = Number(a.ageDays);
    return a.ageDays === undefined || a.ageDays === "" || Number.isNaN(n) ? null : n;
  };

  return {
    meetingId: meeting?.id ?? null,
    nextMeeting: next,
    meeting: meeting
      ? {
          id: meeting.id,
          date: meeting.date,
          title: meeting.title,
          kind: meeting.kind,
          periodStart: meeting.periodStart,
          periodEnd: meeting.periodEnd,
          preparedAt: meeting.preparedAt,
        }
      : null,
    counts,
    topPriority: [...entries]
      .sort(byEntryRank)
      .slice(0, 4)
      .map((e) => ({
        id: e.id,
        name: e.name,
        headline: headlineOf(e),
        health: healthOf(e),
        urgency: urgencyOf(e),
        owner: e.owner ?? "",
      })),
    unanswered: audit
      .filter((a) => a.status === "noreply")
      .sort((a, b) => (age(b) ?? -1) - (age(a) ?? -1))
      .slice(0, 4)
      .map((a) => ({ id: a.id, party: a.party, subject: a.subject ?? "", owner: a.owner ?? "", ageDays: age(a) })),
  };
}

export async function buildBriefingOverview(): Promise<BriefingOverview> {
  const [meetingDocs, questionDocs, next] = await Promise.all([listDocs("meetings"), listDocs("questions"), currentNextMeeting()]);
  const meeting = newestMeeting(rows<BMeeting>(meetingDocs));
  const questions = rows<BQuestion>(questionDocs);
  if (!meeting) return summarise(null, [], [], questions, next);
  const [entryDocs, auditDocs] = await Promise.all([listDocs("entries", meeting.id), listDocs("audit", meeting.id)]);
  return summarise(meeting, rows<BEntry>(entryDocs), rows<BAudit>(auditDocs), questions, next);
}
