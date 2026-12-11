import { headers } from "next/headers";
import { isManager } from "@/lib/roles";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { financeForViewer, type FinanceVR } from "@/lib/heartbeat/finance";
import { readHeartbeat } from "@/lib/heartbeat/read";
import { loadValueReturned, type ValueReturnedData } from "@/lib/value-returned";
import { VrBetterment, VrConnections, VrHero, VrShell } from "@/components/value-returned/ValueReturnedView";
import { Commercial, Corrections, DecisionDesk, Evidence, Finance, Gate, Growth, Hr, Meetings, Operations, Team, Travel } from "@/components/value-returned/Sections";
import "@/components/value-returned/value-returned.css";

export type VrPanels = Record<"finance" | "operations" | "team" | "sales" | "evidence", React.ReactNode>;

/** Value returned, split into Heartbeat tab panels. Admins and owners only (checked on the server); null otherwise. */
export async function loadValueReturnedPanels(): Promise<VrPanels | null> {
  const h = headers();
  const role = h.get("x-role");
  if (!isManager(role)) return null;
  const data: ValueReturnedData = await loadValueReturned();
  const canSee = canSeeHeartbeat(h.get("x-user"), role);
  const hb = canSee ? await readHeartbeat().catch(() => null) : null;
  const finance: FinanceVR | null = hb
    ? financeForViewer(true, { spend: hb.cards.find((c) => c.key === "software")!.metric, months: hb.software?.months ?? null, topVendors: hb.software?.topVendors ?? [] })
    : null;
  const wrap = (n: React.ReactNode) => <div className="mt-4"><VrShell flag={false}>{n}</VrShell></div>;
  return {
    finance: wrap(<div className="layout"><div className="desktop"><Finance finance={finance} /></div></div>),
    operations: wrap(<><Operations data={data} /><Meetings data={data} /></>),
    team: wrap(<><Hr /><div className="layout"><div className="desktop"><Team /></div><Travel /></div></>),
    sales: wrap(<><Commercial data={data} /><div className="layout"><div className="desktop"><DecisionDesk /><Growth data={data} /></div></div></>),
    evidence: wrap(
      <>
        <div className="flag">OWNER-ONLY PREVIEW · NOT A GENERATED REPORT</div>
        <VrHero data={data} />
        <Gate />
        <VrConnections data={data} />
        <VrBetterment />
        <Evidence />
        <Corrections />
        <footer className="quiet">Private review only. No report, meeting, booking, approval or team score is produced by this page.</footer>
      </>,
    ),
  };
}
