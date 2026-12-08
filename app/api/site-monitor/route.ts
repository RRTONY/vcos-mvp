import { NextRequest, NextResponse } from "next/server";
import { getCached, recordSuccess } from "@/lib/api-cache";

const SITE_MONITOR_SOURCE = "site-monitor";
const STALE_AFTER_MS = 26 * 60 * 60 * 1000;

// GET: last daily monitor run, for the Websites section on /systems.
export async function GET() {
  const row = await getCached(SITE_MONITOR_SOURCE);
  if (!row) return NextResponse.json({ run: null, stale: true });
  const run = row.data as { runAt?: string };
  const at = run.runAt ?? row.fetched_at;
  const stale = Date.now() - new Date(at).getTime() > STALE_AFTER_MS;
  return NextResponse.json({ run: row.data, stale });
}

// POST: the monitor (monitor/report.ts) stores its run. Cron secret only.
export async function POST(req: NextRequest) {
  if (req.headers.get("x-cron-secret") !== process.env.CRON_SECRET || !process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.sites) || typeof body.runAt !== "string") {
    return NextResponse.json({ error: "Bad run" }, { status: 400 });
  }
  await recordSuccess(SITE_MONITOR_SOURCE, body);
  return NextResponse.json({ ok: true });
}
