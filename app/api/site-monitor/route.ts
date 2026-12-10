import { NextRequest, NextResponse } from "next/server";
import { getCached, recordSuccess } from "@/lib/api-cache";
import { handleGet, handlePost } from "@/lib/site-monitor-handlers";

// GET (cron secret or owner/admin session): last daily monitor run, for the Websites section on /systems.
export async function GET(req: NextRequest) {
  const r = await handleGet(getCached, req);
  return NextResponse.json(r.body, { status: r.status });
}

// POST: the monitor (monitor/report.ts) stores its run. Cron secret only.
export async function POST(req: NextRequest) {
  const r = await handlePost(req, recordSuccess);
  return NextResponse.json(r.body, { status: r.status });
}
