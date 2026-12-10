import { NextRequest, NextResponse } from "next/server";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { readHeartbeat } from "@/lib/heartbeat/read";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!canSeeHeartbeat(req.headers.get("x-user"), req.headers.get("x-role")))
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  return NextResponse.json(await readHeartbeat());
}
