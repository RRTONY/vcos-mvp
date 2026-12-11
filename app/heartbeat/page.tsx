import { headers } from "next/headers";
import { redirect } from "next/navigation";
import CashCard from "@/components/heartbeat/CashCard";
import PayablesCard from "@/components/heartbeat/PayablesCard";
import PlaceholderCard from "@/components/heartbeat/PlaceholderCard";
import PnlCard from "@/components/heartbeat/PnlCard";
import ReceivablesCard from "@/components/heartbeat/ReceivablesCard";
import SoftwareSpendCard from "@/components/heartbeat/SoftwareSpendCard";
import ConnectQuickBooks from "@/components/heartbeat/ConnectQuickBooks";
import { getCached } from "@/lib/api-cache";
import { TOKEN_SOURCE } from "@/lib/heartbeat/qbo-client";
import { QBO_MESSAGES, qboMessage } from "@/lib/heartbeat/qbo-connect";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { connectedBanner } from "@/lib/heartbeat/finance";
import HeartbeatTabs from "@/components/heartbeat/HeartbeatTabs";
import UnsignedContracts from "@/components/heartbeat/UnsignedContracts";
import { loadValueReturnedPanels } from "@/components/heartbeat/ValueReturnedSection";
import { readContracts } from "@/lib/heartbeat/contracts";
import { readHeartbeat } from "@/lib/heartbeat/read";

export const dynamic = "force-dynamic";

export default async function HeartbeatPage({ searchParams }: { searchParams?: { qbo?: string; reason?: string } }) {
  const h = headers();
  if (!canSeeHeartbeat(h.get("x-user"), h.get("x-role"))) redirect("/");
  const view = await readHeartbeat();
  const isOwner = h.get("x-role") === "owner";
  let label = "";
  let message: string | undefined;
  let isError = false;
  if (isOwner) {
    const saved = await getCached(TOKEN_SOURCE).catch(() => null);
    const connected = !!saved || !!process.env.QBO_REFRESH_TOKEN;
    const synced = view.cards.some((c) => c.metric.lastSync);
    if (!connected) label = "Connect QuickBooks";
    else if (!synced) label = "Reconnect";
    const q = searchParams?.qbo;
    if (q === "connected") message = connectedBanner(view.cards.map((c) => c.metric.lastSync), QBO_MESSAGES.connected);
    else if (q === "error") {
      isError = true;
      message = qboMessage(searchParams?.reason) ?? "QuickBooks could not be connected.";
      if (!label) label = "Reconnect";
    }
  }
  const contracts = await readContracts();
  const vr = await loadValueReturnedPanels();
  const card = (key: string) => view.cards.find((c) => c.key === key)!;

  return (
    <div className="pt-4">
      <h1 className="font-display text-2xl font-extrabold text-ink">Heartbeat</h1>
      <p className="text-sm text-ink3 mt-1 mb-5">
        Finance at a glance. Read only from QuickBooks. A figure stays blank until it has been synced.
      </p>
      <HeartbeatTabs
        panels={{
          overview: (
            <>
              {vr?.flag}
              <UnsignedContracts state={contracts} />
            </>
          ),
          finance: (
            <>
              {isOwner && (label || message) && <ConnectQuickBooks label={label} message={message} isError={isError} />}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <SoftwareSpendCard metric={card("software").metric} detail={card("software").detail} />
                <CashCard metric={card("cash").metric} />
                <PnlCard metric={card("pl").metric} />
                <ReceivablesCard metric={card("ar").metric} />
                <PayablesCard metric={card("ap").metric} />
                {view.placeholders.map((p) => (
                  <PlaceholderCard key={p.key} title={p.title} source={p.source} />
                ))}
              </div>
              {vr?.finance}
            </>
          ),
          operations: vr?.operations ?? null,
          team: vr?.team ?? null,
          sales: vr?.sales ?? null,
          evidence: vr?.evidence ?? null,
        }}
      />
    </div>
  );
}
