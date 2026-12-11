export const HEARTBEAT_TABS = [
  { id: "overview", label: "Overview" },
  { id: "finance", label: "Finance" },
  { id: "evidence", label: "Evidence" },
] as const;

export type HeartbeatTabId = (typeof HEARTBEAT_TABS)[number]["id"];

/** Active tab from ?tab=. Unknown/missing falls back to Finance after a QuickBooks connect (?qbo=connected), else Overview. */
export function parseHeartbeatTab(tab: string | null | undefined, qbo?: string | null): HeartbeatTabId {
  const found = HEARTBEAT_TABS.find((t) => t.id === tab);
  if (found) return found.id;
  return qbo === "connected" ? "finance" : "overview";
}
