// Slack reminders for Questions for Tony (Darryl's handoff, phase 6; docs/04,
// wording docs/05, slots from code/jobs/question-reminders.ts).
//
// Run every 15 minutes (netlify/functions/question-reminders.ts → POST
// /api/cron/question-reminders). It works out the next meeting, finds any
// slot due in the last 15 minutes (Pacific; offsets from the meeting DATE, so a
// moved meeting moves its reminders), and sends it once (reminderLog).
//
// SAFETY: nothing is sent unless QUESTION_REMINDERS_SEND=true. Otherwise every
// message is only written to the function log (dry run) and nothing is logged as
// sent, so turning sending on later still sends the next due slot.
// Channel posts go only to SLACK_TEAM_CHANNEL; DMs only to people on the
// check-in roster who haven't answered for that meeting, and to Tony for urgent
// questions (TONY_SLACK_USER_ID).
import { getDoc, setDoc, type BriefingActor } from "./briefing";
import { checkinRoster, currentNextMeeting, listCheckins } from "./checkins";
import { addDays, pacificNow, type MeetingKind, type MeetingRef, type PT } from "./cycle";
import { postBlocks, slackGet } from "./slack";
import type { RosterPerson } from "./checkins";

type Audience = "channel" | "nonresponders";
export interface Slot {
  id: string;
  kind: MeetingKind;
  daysBefore: number; // relative to the meeting date
  hour: number; // Pacific
  minute: number;
  audience: Audience;
  tone: "broadcast" | "nudge" | "last";
}

/** One place to edit the times (Pacific). Mirrors docs/04 §2. */
export const SLOTS: Slot[] = [
  { id: "mon-fri-0900", kind: "Monday", daysBefore: 3, hour: 9, minute: 0, audience: "channel", tone: "broadcast" },
  { id: "mon-sun-1700", kind: "Monday", daysBefore: 1, hour: 17, minute: 0, audience: "nonresponders", tone: "nudge" },
  { id: "mon-mon-0830", kind: "Monday", daysBefore: 0, hour: 8, minute: 30, audience: "nonresponders", tone: "last" },
  { id: "thu-wed-0900", kind: "Thursday", daysBefore: 1, hour: 9, minute: 0, audience: "channel", tone: "broadcast" },
  { id: "thu-wed-1500", kind: "Thursday", daysBefore: 1, hour: 15, minute: 0, audience: "nonresponders", tone: "nudge" },
  { id: "thu-thu-0830", kind: "Thursday", daysBefore: 0, hour: 8, minute: 30, audience: "nonresponders", tone: "last" },
];

export const WINDOW_MINUTES = 15; // = the cron interval

/** Slots for this meeting that fall due in the 15 minutes up to `now`. Pure. */
export function dueSlots(meeting: MeetingRef, now: PT): Slot[] {
  const nowMin = now.hour * 60 + now.minute;
  return SLOTS.filter((s) => s.kind === meeting.kind).filter((s) => {
    const slotMin = s.hour * 60 + s.minute;
    return now.date === addDays(meeting.date, -s.daysBefore) && nowMin >= slotMin && nowMin < slotMin + WINDOW_MINUTES;
  });
}

export const sendingEnabled = () => process.env.QUESTION_REMINDERS_SEND === "true";
const baseUrl = () => (process.env.VCOS_BASE_URL ?? process.env.NEXT_PUBLIC_URL ?? process.env.URL ?? "").replace(/\/$/, "");
const questionsUrl = () => `${baseUrl()}/command-centre/questions`;
const pretty = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dayOf = (m: MeetingRef) => (m.kind === "Monday" ? "Monday's" : "Thursday's");

function buttons(m: MeetingRef) {
  return {
    type: "actions",
    elements: [
      { type: "button", text: { type: "plain_text", text: "Ask a question" }, url: questionsUrl(), style: "primary" },
      { type: "button", text: { type: "plain_text", text: "I have none" }, action_id: "qft_none", value: m.id },
    ],
  };
}

export function broadcastMessage(m: MeetingRef) {
  const text = `Questions for Tony are open for ${dayOf(m)} team meeting (${pretty(m.date)}). You can ask any time. If you have a question, add it in Command Centre. If you don't, tap *I have none* so we know.`;
  return { text: "Questions for Tony are open", blocks: [{ type: "section", text: { type: "mrkdwn", text } }, buttons(m)] };
}

export function nudgeMessage(m: MeetingRef, firstName: string, tone: "nudge" | "last") {
  const text =
    tone === "last"
      ? `Hi ${firstName}, last call: the team meeting is today. Any questions for Tony? Add one now and he'll see it before the meeting.`
      : `Hi ${firstName}, ${dayOf(m)} team meeting is tomorrow. Do you have any questions for Tony? You can ask any time and he'll see them before the meeting.`;
  return { text: "Any questions for Tony?", blocks: [{ type: "section", text: { type: "mrkdwn", text } }, buttons(m)] };
}

const JOB: BriefingActor = { kind: "service", name: "Question reminders" };

// Most team_members rows have no slack_user_id yet (2 of 9 on 2026-12-02), so
// fall back to Slack's users.lookupByEmail (read-only), cached per process.
const slackIdCache = new Map<string, string | null>();
export async function slackIdFor(p: Pick<RosterPerson, "slackUserId" | "email">): Promise<string | null> {
  if (p.slackUserId) return p.slackUserId;
  const email = p.email?.trim().toLowerCase();
  if (!email || !process.env.SLACK_BOT_TOKEN) return null;
  if (slackIdCache.has(email)) return slackIdCache.get(email)!;
  const r = await slackGet("users.lookupByEmail", { email }).catch(() => null);
  const id = r?.ok ? (r.user?.id as string) : null;
  slackIdCache.set(email, id);
  return id;
}

async function send(channel: string, msg: { text: string; blocks: unknown[] }, what: string): Promise<void> {
  if (!sendingEnabled()) {
    console.log(`[question-reminders] DRY RUN ${what} → ${channel}: ${JSON.stringify(msg.blocks[0])}`);
    return;
  }
  await postBlocks(channel, msg.text, msg.blocks);
}

export interface ReminderRun {
  meeting: MeetingRef;
  now: PT;
  dryRun: boolean;
  slots: { id: string; status: "sent" | "already-sent" | "dry-run" | "skipped"; sentTo: string[]; note?: string }[];
}

export async function runQuestionReminders(now: PT = pacificNow()): Promise<ReminderRun> {
  const meeting = await currentNextMeeting();
  const dryRun = !sendingEnabled();
  const run: ReminderRun = { meeting, now, dryRun, slots: [] };

  for (const slot of dueSlots(meeting, now)) {
    const logId = `${meeting.id}_${slot.id}`;
    if (await getDoc("reminderLog", logId)) {
      run.slots.push({ id: slot.id, status: "already-sent", sentTo: [] });
      continue;
    }
    const sentTo: string[] = [];
    const failures: string[] = [];
    if (slot.audience === "channel") {
      const channel = process.env.SLACK_TEAM_CHANNEL;
      if (!channel) {
        run.slots.push({ id: slot.id, status: "skipped", sentTo, note: "SLACK_TEAM_CHANNEL not set" });
        continue;
      }
      await send(channel, broadcastMessage(meeting), slot.id).then(
        () => sentTo.push("channel"),
        (e: Error) => failures.push(`channel: ${e.message}`),
      );
    } else {
      const [roster, done] = await Promise.all([checkinRoster(), listCheckins(meeting.id)]);
      const answered = new Set(done.map((c) => c.userKey));
      for (const p of roster.filter((r) => !answered.has(r.key))) {
        const slackId = await slackIdFor(p);
        if (!slackId) {
          failures.push(`${p.key}: no Slack user found (no slack_user_id, email lookup failed)`);
          continue;
        }
        await send(slackId, nudgeMessage(meeting, p.name.split(" ")[0], slot.tone as "nudge" | "last"), `${slot.id} ${p.key}`).then(
          () => sentTo.push(p.key),
          (e: Error) => failures.push(`${p.key}: ${e.message}`),
        );
      }
    }
    if (dryRun) {
      run.slots.push({ id: slot.id, status: "dry-run", sentTo, note: failures.join("; ") || undefined });
      continue;
    }
    await setDoc(JOB, "reminderLog", logId, {
      meetingId: meeting.id,
      slotId: slot.id,
      sentAt: Date.now(),
      sentTo,
      ok: failures.length === 0,
      ...(failures.length ? { failures } : {}),
    });
    run.slots.push({ id: slot.id, status: "sent", sentTo, note: failures.join("; ") || undefined });
  }
  return run;
}

/** Immediate DM to Tony when a question "Needs an answer before the meeting" (docs/04 §4). Never throws. */
export async function notifyTonyUrgent(q: { name: string; topic: string; text: string }): Promise<void> {
  const tony = process.env.TONY_SLACK_USER_ID;
  if (!tony) return;
  const line = `${q.name} needs an answer before the meeting: ${q.topic ? `[${q.topic}] ` : ""}${q.text}`;
  const msg = {
    text: line,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: line } },
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Answer it in Command Centre" }, url: questionsUrl(), style: "primary" }] },
    ],
  };
  try {
    await send(tony, msg, "urgent question");
  } catch (e) {
    console.error("[question-reminders] urgent DM to Tony failed:", (e as Error).message);
  }
}
