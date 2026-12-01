// Questions for Tony reminders (Darryl's handoff, phase 6, lib/question-reminders.ts).
//   POST (x-cron-secret, every 15 min from netlify/functions/question-reminders.ts):
//        send whatever is due. Sends nothing unless QUESTION_REMINDERS_SEND=true.
//   GET  ?at=<ISO time> (admins): preview only. Which reminders would be due at that
//        time and who would get them. Never sends, never writes.
import { NextRequest, NextResponse } from "next/server";
import { isManager } from "@/lib/roles";
import { pacificNow } from "@/lib/cycle";
import { checkinRoster, currentNextMeeting, listCheckins } from "@/lib/checkins";
import { dueSlots, runQuestionReminders, sendingEnabled, slackIdFor, SLOTS } from "@/lib/question-reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runQuestionReminders());
  } catch (e) {
    console.error("[question-reminders] failed:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  if (!isManager(req.headers.get("x-role")))
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const at = req.nextUrl.searchParams.get("at");
  const when = at ? new Date(at) : new Date();
  if (Number.isNaN(when.getTime())) return NextResponse.json({ error: "Invalid at" }, { status: 400 });
  try {
    const now = pacificNow(when);
    const meeting = await currentNextMeeting();
    const due = dueSlots(meeting, now);
    const [roster, done] = await Promise.all([checkinRoster(), listCheckins(meeting.id)]);
    const answered = new Set(done.map((c) => c.userKey));
    const waiting = roster.filter((p) => !answered.has(p.key));
    const slackIds = new Map(await Promise.all(waiting.map(async (p) => [p.key, await slackIdFor(p)] as const)));
    return NextResponse.json({
      sendingEnabled: sendingEnabled(),
      teamChannelSet: !!process.env.SLACK_TEAM_CHANNEL,
      tonyDmSet: !!process.env.TONY_SLACK_USER_ID,
      meeting,
      now,
      due: due.map((s) => ({
        id: s.id,
        audience: s.audience,
        recipients:
          s.audience === "channel"
            ? ["team channel"]
            : waiting.map((p) => `${p.name}${slackIds.get(p.key) ? "" : " (no Slack user found)"}`),
      })),
      schedule: SLOTS.filter((s) => s.kind === meeting.kind).map((s) => `${s.id}: ${s.daysBefore} day(s) before, ${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")} PT, ${s.audience}`),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
