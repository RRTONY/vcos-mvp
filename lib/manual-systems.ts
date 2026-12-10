// Defaults for the manually managed systems on /systems. Gmail and QuickBooks are not connected to anything,
// so they show unknown / "Not connected" instead of claiming "Operational" (live-data rule).
export type ManualStatus = "green" | "amber" | "red" | "unknown";

export const MANUAL_DEFAULTS: Record<string, { status: ManualStatus; detail: string }> = {
  Gmail: { status: "unknown", detail: "Not connected" },
  "BILL.com": { status: "green", detail: "Operational" },
  QuickBooks: { status: "unknown", detail: "Not connected" },
  Bitwarden: { status: "green", detail: "Operational" },
  Braintrust: { status: "green", detail: "Operational" },
  "Email Meter": { status: "green", detail: "Operational" },
  WebWork: { status: "green", detail: "Operational" },
  "Manus/AI": { status: "green", detail: "Operational" },
};

type Row = { status: string; detail: string } | undefined | null;

/** A stored row overrides the default. */
export function resolveManual(key: string, row: Row): { status: ManualStatus; detail: string } {
  if (row) return { status: row.status as ManualStatus, detail: row.detail };
  return MANUAL_DEFAULTS[key];
}

/** Stored row wins; no row and a live status for the key -> live; else the default. */
export function resolveWithLive(
  key: string,
  row: Row,
  live: { status: ManualStatus; detail: string } | null,
): { status: ManualStatus; detail: string } {
  if (row) return resolveManual(key, row);
  return live ?? resolveManual(key, row);
}
