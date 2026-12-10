import { headers } from "next/headers";
import { redirect } from "next/navigation";
import CashCard from "@/components/heartbeat/CashCard";
import PayablesCard from "@/components/heartbeat/PayablesCard";
import PlaceholderCard from "@/components/heartbeat/PlaceholderCard";
import PnlCard from "@/components/heartbeat/PnlCard";
import ReceivablesCard from "@/components/heartbeat/ReceivablesCard";
import SoftwareSpendCard from "@/components/heartbeat/SoftwareSpendCard";
import { canSeeHeartbeat } from "@/lib/heartbeat/access";
import { readHeartbeat } from "@/lib/heartbeat/read";

export const dynamic = "force-dynamic";

export default async function HeartbeatPage() {
  const h = headers();
  if (!canSeeHeartbeat(h.get("x-user"), h.get("x-role"))) redirect("/");
  const view = await readHeartbeat();
  const card = (key: string) => view.cards.find((c) => c.key === key)!;

  return (
    <div className="pt-4">
      <h1 className="font-display text-2xl font-extrabold text-ink">Heartbeat</h1>
      <p className="text-sm text-ink3 mt-1 mb-5">
        Finance at a glance. Read only from QuickBooks. A figure stays blank until it has been synced.
      </p>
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
    </div>
  );
}
