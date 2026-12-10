import { NextRequest, NextResponse } from "next/server";
import { dbTokenStore } from "@/lib/heartbeat/refresh";
import { finishConnect, siteUrl, STATE_COOKIE } from "@/lib/heartbeat/qbo-connect";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const r = await finishConnect({
    role: req.headers.get("x-role"),
    query: req.nextUrl.searchParams,
    cookieState: req.cookies.get(STATE_COOKIE)?.value ?? null,
    env: process.env,
    store: dbTokenStore,
  });
  // 403 and bad state are plain errors; everything else lands back on the page.
  if (!r.ok && (r.status === 403 || r.reason === "bad_state")) {
    const res = NextResponse.json({ error: r.reason }, { status: r.status });
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/heartbeat/qbo" });
    return res;
  }
  const to = new URL("/heartbeat", siteUrl() || req.url);
  if (r.ok) to.searchParams.set("qbo", "connected");
  else {
    to.searchParams.set("qbo", "error");
    to.searchParams.set("reason", r.reason);
  }
  const res = NextResponse.redirect(to);
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/heartbeat/qbo" });
  return res;
}
