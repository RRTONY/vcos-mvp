import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { isManager } from "@/lib/roles";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { financeForViewer } from "@/lib/heartbeat/finance";
import { readHeartbeat } from "@/lib/heartbeat/read";
import { loadValueReturned } from "@/lib/value-returned";
import ValueReturnedView from "@/components/value-returned/ValueReturnedView";
import "@/components/value-returned/value-returned.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Value Returned · VCoS",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function ValueReturnedPage() {
  // Server-side block: only admins and owners get past here (not just hidden in the nav).
  const token = cookies().get(COOKIE_NAME)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session || !isManager(session.role)) redirect("/");
  const data = await loadValueReturned();
  // Finance follows the Heartbeat gate: a viewer who cannot see Heartbeat gets "Not measured · restricted".
  const canSee = canSeeHeartbeat(session.username, session.role);
  const hb = canSee ? await readHeartbeat().catch(() => null) : null;
  const finance = hb
    ? financeForViewer(true, { spend: hb.cards.find((c) => c.key === "software")!.metric, months: hb.software?.months ?? null, topVendors: hb.software?.topVendors ?? [] })
    : null;
  return <ValueReturnedView data={data} finance={finance} />;
}
