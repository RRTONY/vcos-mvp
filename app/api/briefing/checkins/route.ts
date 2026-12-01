// Check-ins for Questions for Tony (Darryl's handoff, phase 4, docs/03).
//   GET  [?meetingId=YYYY-MM-DD]  → { meeting, mine, inRoster, all? }   inRoster = this
//        person is asked each cycle (prompts only show to them). all = roster with each
//        person's check-in or "not yet" (admins only). Default meeting: the next one.
//   POST { status: "none", source }  → the signed-in person's check-in for the next
//        meeting. ("asked" is recorded by sending a question.)
import { NextRequest, NextResponse } from "next/server";
import { isManager } from "@/lib/roles";
import { actorFromSession } from "@/lib/briefing";
import {
  CHECKIN_SOURCES,
  checkinRoster,
  currentNextMeeting,
  getCheckin,
  listCheckins,
  personFromUsername,
  saveCheckin,
  type CheckinSource,
} from "@/lib/checkins";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest) {
  const username = req.headers.get("x-user");
  const role = req.headers.get("x-role");
  if (!username || !role) return fail("Unauthorized", 401);
  try {
    const asked = req.nextUrl.searchParams.get("meetingId");
    if (asked && !/^\d{4}-\d{2}-\d{2}$/.test(asked)) return fail("Invalid meetingId", 400);
    const meeting = await currentNextMeeting();
    const meetingId = asked ?? meeting.id;
    const [mine, roster] = await Promise.all([getCheckin(meetingId, username.toLowerCase()), checkinRoster()]);
    const inRoster = roster.some((p) => p.key === username.toLowerCase());
    if (!isManager(role)) return NextResponse.json({ meeting, meetingId, mine, inRoster });
    const saved = await listCheckins(meetingId);
    const byKey = new Map(saved.map((c) => [c.userKey, c]));
    const all = roster.map(
      (p) => byKey.get(p.key) ?? { meetingId, userKey: p.key, name: p.name, status: "not yet" as const, source: null, count: 0, at: null },
    );
    return NextResponse.json({ meeting, meetingId, mine, inRoster, all });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}

export async function POST(req: NextRequest) {
  const username = req.headers.get("x-user");
  if (!username || !req.headers.get("x-role")) return fail("Unauthorized", 401);
  const body = (await req.json().catch(() => null)) as { status?: string; source?: string } | null;
  if (body?.status !== "none") return fail('status must be "none" (send a question to record "asked")', 400);
  const source = (CHECKIN_SOURCES as string[]).includes(String(body.source)) ? (body.source as CheckinSource) : "questions-page";
  try {
    const [meeting, person, actor] = await Promise.all([currentNextMeeting(), personFromUsername(username), actorFromSession(username)]);
    const saved = await saveCheckin(actor, meeting.id, person, "none", source);
    return NextResponse.json({ meeting, mine: saved });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}
