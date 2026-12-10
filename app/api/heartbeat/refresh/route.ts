import { NextRequest, NextResponse } from "next/server";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { runHeartbeatRefresh } from "@/lib/heartbeat/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Cron (x-cron-secret, every 6h) or an allowed user.
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const isCron = !!secret && req.headers.get("x-cron-secret") === secret;
  if (!isCron && !canSeeHeartbeat(req.headers.get("x-user"), req.headers.get("x-role")))
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const r = await runHeartbeatRefresh();
  return NextResponse.json(r);
}
