"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import TabBar from "@/components/TabBar";
import { HEARTBEAT_TABS, parseHeartbeatTab, type HeartbeatTabId } from "@/lib/heartbeat/tabs";

/** Heartbeat sections in tabs. Panels are server-rendered by the page; only the active one is shown. */
export default function HeartbeatTabs({ panels }: { panels: Record<HeartbeatTabId, React.ReactNode> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const active = parseHeartbeatTab(params.get("tab"), params.get("qbo"));

  function change(id: HeartbeatTabId) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  return (
    <>
      <TabBar tabs={HEARTBEAT_TABS} active={active} onChange={change} />
      <div className="pt-4">{panels[active]}</div>
    </>
  );
}
