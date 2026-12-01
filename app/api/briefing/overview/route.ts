// GET /api/briefing/overview: counts and short lists for the Dashboard's
// "CEO Command Centre" block (Darryl's handoff, docs/03). Read-only. Same
// sign-in rules as /api/briefing: a signed-in VCoS user or a scheduled job.
import { NextRequest, NextResponse } from "next/server";
import { isServiceRequest } from "@/lib/briefing-auth";
import { buildBriefingOverview } from "@/lib/briefing-overview";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const signedIn = !!req.headers.get("x-user") && !!req.headers.get("x-role");
  if (!signedIn && !isServiceRequest(req.headers))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await buildBriefingOverview());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
