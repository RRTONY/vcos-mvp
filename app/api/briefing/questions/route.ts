// Send a question to Tony (Darryl's handoff, phase 4). Always open: it is saved
// for the next meeting (lib/cycle.ts), the asker comes from the sign-in, and
// their check-in becomes "asked". Answering stays on /api/briefing (update).
//   POST { topic, text, urgent } → { ok, id, meetingId }
import { NextRequest, NextResponse } from "next/server";
import { actorFromSession } from "@/lib/briefing";
import { addQuestion, personFromUsername } from "@/lib/checkins";
import { notifyTonyUrgent } from "@/lib/question-reminders";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const username = req.headers.get("x-user");
  if (!username || !req.headers.get("x-role")) return fail("Unauthorized", 401);
  const actor = await actorFromSession(username);
  if (actor.kind === "viewer") return fail("View-only access: you can answer questions only.", 403);
  const body = (await req.json().catch(() => null)) as { topic?: unknown; text?: unknown; urgent?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  if (!text) return fail("Type a question first.", 400);
  if (text.length > 3000 || topic.length > 200) return fail("That question is too long.", 400);
  try {
    const saved = await addQuestion(actor, username, { topic, text, urgent: body?.urgent === true });
    // "Needs an answer before the meeting": DM Tony right away (dry run unless
    // QUESTION_REMINDERS_SEND=true). Never fails the question.
    if (body?.urgent === true) {
      const person = await personFromUsername(username);
      await notifyTonyUrgent({ name: person.name, topic, text });
    }
    return NextResponse.json({ ok: true, ...saved });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}
