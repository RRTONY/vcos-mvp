import { NextRequest, NextResponse } from "next/server";
import { startConnect, STATE_COOKIE, STATE_MAX_AGE } from "@/lib/heartbeat/qbo-connect";

export const dynamic = "force-dynamic";

// Owner only (not canSeeHeartbeat: other members may view Heartbeat but not connect).
export async function GET(req: NextRequest) {
  const r = startConnect(req.headers.get("x-role"), process.env);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const res = NextResponse.redirect(r.url);
  res.cookies.set(STATE_COOKIE, r.state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/heartbeat/qbo",
    maxAge: STATE_MAX_AGE,
  });
  return res;
}
