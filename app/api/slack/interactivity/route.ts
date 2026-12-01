// Slack button clicks for the Questions for Tony reminders (Darryl's handoff,
// phase 6, docs/03). Handles "I have none" (action_id qft_none, value = meeting
// id): records that person's check-in as "none" (source slack) and replaces
// the message with a confirmation. Verified with SLACK_SIGNING_SECRET
// (HMAC, 5-minute replay window). No VCoS session: middleware lets this path
// through and this route checks the signature itself.
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getTeamMembers } from "@/lib/team-db";
import { saveCheckin } from "@/lib/checkins";
import { slackGet } from "@/lib/slack";

export const dynamic = "force-dynamic";

function verified(raw: string, ts: string | null, sig: string | null): boolean {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 60 * 5) return false;
  const mine = "v0=" + crypto.createHmac("sha256", secret).update(`v0:${ts}:${raw}`).digest("hex");
  const a = Buffer.from(mine);
  const b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const pretty = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verified(raw, req.headers.get("x-slack-request-timestamp"), req.headers.get("x-slack-signature")))
    return new NextResponse("bad signature", { status: 401 });

  let payload: { user?: { id?: string }; actions?: { action_id?: string; value?: string }[] } = {};
  try {
    payload = JSON.parse(new URLSearchParams(raw).get("payload") ?? "{}");
  } catch {
    return new NextResponse(null, { status: 200 });
  }
  const action = payload.actions?.[0];
  if (action?.action_id !== "qft_none") return new NextResponse(null, { status: 200 });
  const meetingId = String(action.value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meetingId)) return new NextResponse(null, { status: 200 });

  // Match by stored slack_user_id, else by the email Slack has for this user.
  const members = await getTeamMembers(true);
  let member = members.find((m) => m.slack_user_id && m.slack_user_id === payload.user?.id);
  if (!member && payload.user?.id) {
    const info = await slackGet("users.info", { user: payload.user.id }).catch(() => null);
    const email = String(info?.user?.profile?.email ?? "").toLowerCase();
    if (email) member = members.find((m) => m.email?.toLowerCase() === email);
  }
  if (!member?.vcos_username)
    return NextResponse.json({ response_type: "ephemeral", replace_original: false, text: "I couldn't match your Slack account to VCoS. Please answer in Command Centre." });

  await saveCheckin({ kind: "service", name: "Slack" }, meetingId, { key: member.vcos_username.toLowerCase(), name: member.full_name }, "none", "slack");
  return NextResponse.json({
    replace_original: true,
    text: `Thanks, noted: no questions for the ${pretty(meetingId)} meeting. You can still add one any time.`,
  });
}
