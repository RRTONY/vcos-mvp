import { headers } from "next/headers";
import { isManager } from "@/lib/roles";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { financeForViewer } from "@/lib/heartbeat/finance";
import { readHeartbeat } from "@/lib/heartbeat/read";
import { loadValueReturned } from "@/lib/value-returned";
import ValueReturnedView from "@/components/value-returned/ValueReturnedView";
import "@/components/value-returned/value-returned.css";

/** Value returned, embedded in Heartbeat. Admins and owners only (checked on the server). */
export default async function ValueReturnedSection() {
  const h = headers();
  const role = h.get("x-role");
  if (!isManager(role)) return null;
  const data = await loadValueReturned();
  const canSee = canSeeHeartbeat(h.get("x-user"), role);
  const hb = canSee ? await readHeartbeat().catch(() => null) : null;
  const finance = hb
    ? financeForViewer(true, { spend: hb.cards.find((c) => c.key === "software")!.metric, months: hb.software?.months ?? null, topVendors: hb.software?.topVendors ?? [] })
    : null;
  return (
    <div className="mt-4">
      <ValueReturnedView data={data} finance={finance} />
    </div>
  );
}
