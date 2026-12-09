// Value Returned: ClickUp pipeline counts (read-only towards ClickUp).
//   POST -> count records and closed tasks, store in vcos_api_cache under
//           "value-returned-clickup". Cron secret or admin/owner only.
import { NextRequest, NextResponse } from "next/server";
import { recordFailure, recordSuccess } from "@/lib/api-cache";
import { isManager } from "@/lib/roles";
import { VALUE_RETURNED_CLICKUP_SOURCE, buildValueReturnedClickUp } from "@/lib/value-returned-clickup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const isCron = !!process.env.CRON_SECRET && req.headers.get("x-cron-secret") === process.env.CRON_SECRET;
  if (!isCron && !isManager(req.headers.get("x-role")))
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  const apiKey = process.env.CLICKUP_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "CLICKUP_API_KEY is not set" }, { status: 500 });
  try {
    const result = await buildValueReturnedClickUp({ apiKey });
    await recordSuccess(VALUE_RETURNED_CLICKUP_SOURCE, result);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await recordFailure(VALUE_RETURNED_CLICKUP_SOURCE, msg).catch(() => {});
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
