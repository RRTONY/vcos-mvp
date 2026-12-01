// Questions for Tony: always open, with check-ins (Darryl's handoff, phase 4;
// docs/01 §4 and docs/02 "questions" + "checkins").
//
// - A new question belongs to the NEXT meeting (lib/cycle.ts nextMeeting).
// - Unanswered questions carry over: the open list is every question with
//   status "open" whose meetingId is the next meeting or earlier.
// - One check-in per person per meeting (doc id `<meetingId>_<userKey>`):
//   "asked" (sent at least one question) or "none". "asked" is sticky.
// Stored in the same briefing_docs table as the other collections.
import { getDoc, listDocs, newDocId, setDoc, type BriefingActor } from "./briefing";
import { getTeamMemberByUsername, getTeamMembers } from "./team-db";
import { BRIEFING_VIEW_ONLY_USERNAMES } from "./constants";
import { nextMeeting, type MeetingKind, type MeetingRef } from "./cycle";
import type { BMeeting } from "./briefing-view";

export type CheckinStatus = "asked" | "none";
export type CheckinSource = "report" | "wednesday-modal" | "dashboard-banner" | "slack" | "questions-page";
export const CHECKIN_SOURCES: CheckinSource[] = ["report", "wednesday-modal", "dashboard-banner", "slack", "questions-page"];

export interface Checkin {
  meetingId: string;
  userKey: string;
  name: string;
  status: CheckinStatus;
  source: CheckinSource | "unknown";
  count: number;
  at: number;
}

export interface RosterPerson {
  key: string; // VCoS login name, lowercase
  name: string;
  slackUserId: string | null;
  email: string | null;
}

const OWNER_USERNAMES = ["tony", "ramprate"];

/**
 * Who is asked each cycle: active team members who file a weekly report and
 * have a VCoS login, except the owners (Darryl's handoff, docs/02 "Team roster").
 */
export async function checkinRoster(): Promise<RosterPerson[]> {
  const members = await getTeamMembers(true);
  return members
    .filter((m) => m.files_report && m.vcos_username)
    .filter((m) => {
      const u = m.vcos_username!.toLowerCase();
      return !OWNER_USERNAMES.includes(u) && !BRIEFING_VIEW_ONLY_USERNAMES.includes(u);
    })
    .map((m) => ({ key: m.vcos_username!.toLowerCase(), name: m.full_name, slackUserId: m.slack_user_id, email: m.email }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const asRef = (m: BMeeting): MeetingRef | null => {
  const date = String(m.date ?? m.id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const kind: MeetingKind = m.kind === "Thursday" ? "Thursday" : "Monday";
  return { id: m.id, date, kind, status: m.status === "upcoming" ? "upcoming" : "past" };
};

/** The meeting new questions and check-ins belong to right now. */
export async function currentNextMeeting(): Promise<MeetingRef> {
  const docs = await listDocs("meetings");
  const refs = docs
    .map((d) => asRef({ ...(d.data as object), id: d.id } as BMeeting))
    .filter((r): r is MeetingRef => !!r);
  return nextMeeting(refs);
}

const checkinId = (meetingId: string, userKey: string) => `${meetingId}_${userKey}`;

export async function getCheckin(meetingId: string, userKey: string): Promise<Checkin | null> {
  const doc = await getDoc("checkins", checkinId(meetingId, userKey));
  return doc ? (doc.data as unknown as Checkin) : null;
}

export async function listCheckins(meetingId: string): Promise<Checkin[]> {
  return (await listDocs("checkins", meetingId)).map((d) => d.data as unknown as Checkin);
}

/** Record "none" (or "asked" from a prompt). "asked" is sticky: "none" never erases it. */
export async function saveCheckin(
  actor: BriefingActor,
  meetingId: string,
  who: { key: string; name: string },
  status: CheckinStatus,
  source: CheckinSource,
): Promise<Checkin> {
  const prev = await getCheckin(meetingId, who.key);
  const next: Checkin = {
    meetingId,
    userKey: who.key,
    name: who.name,
    status: prev?.status === "asked" ? "asked" : status,
    source: prev?.source ?? source,
    count: prev?.count ?? 0,
    at: Date.now(),
  };
  await setDoc(actor, "checkins", checkinId(meetingId, who.key), next as unknown as Record<string, unknown>);
  return next;
}

/** After a question is saved: the asker's check-in becomes "asked", count + 1. */
export async function recordAsked(actor: BriefingActor, meetingId: string, who: { key: string; name: string }): Promise<void> {
  const prev = await getCheckin(meetingId, who.key);
  const next: Checkin = {
    meetingId,
    userKey: who.key,
    name: who.name,
    status: "asked",
    source: prev?.source ?? "questions-page",
    count: (prev?.count ?? 0) + 1,
    at: Date.now(),
  };
  await setDoc(actor, "checkins", checkinId(meetingId, who.key), next as unknown as Record<string, unknown>);
}

/** The signed-in person as the questions list shows them: first name (matches TEAM) + login key. */
export async function personFromUsername(username: string): Promise<{ key: string; name: string; who: string }> {
  const member = await getTeamMemberByUsername(username).catch(() => null);
  const name = member?.full_name ?? username;
  return { key: username.toLowerCase(), name, who: name.split(" ")[0] };
}

export interface NewQuestion {
  topic: string;
  text: string;
  urgent: boolean;
}

/** Save a question for the next meeting and mark the asker's check-in "asked". */
export async function addQuestion(
  actor: BriefingActor,
  username: string,
  q: NewQuestion,
): Promise<{ id: string; meetingId: string }> {
  const meeting = await currentNextMeeting();
  const person = await personFromUsername(username);
  const id = newDocId();
  await setDoc(actor, "questions", id, {
    meetingId: meeting.id,
    who: person.who,
    whoKey: person.key,
    topic: q.topic,
    text: q.text,
    answer: "",
    status: "open",
    urgent: q.urgent,
    late: false,
    createdAt: Date.now(),
  });
  await recordAsked(actor, meeting.id, person);
  return { id, meetingId: meeting.id };
}
