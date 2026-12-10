// Pure counting rules for the dashboard / Value Returned task figures.

const TZ = "America/Los_Angeles";

const ptFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function ptParts(ms: number) {
  const parts = ptFmt.formatToParts(new Date(ms));
  const g = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  return { y: g("year"), mo: g("month"), d: g("day"), h: g("hour"), mi: g("minute"), s: g("second") };
}

/** ms timestamp of 00:00 today in America/Los_Angeles (DST-safe: uses that date's own offset). */
export function startOfTodayPT(nowMs: number): number {
  const { y, mo, d } = ptParts(nowMs);
  const utcMidnight = Date.UTC(y, mo - 1, d, 0, 0, 0);
  // Pacific is UTC-7 (PDT) or UTC-8 (PST); keep the one that formats back to 00:00 on that date.
  for (const offsetH of [7, 8]) {
    const cand = utcMidnight + offsetH * 3600000;
    const p = ptParts(cand);
    if (p.y === y && p.mo === mo && p.d === d && p.h === 0 && p.mi === 0 && p.s === 0) return cand;
  }
  return utcMidnight + 8 * 3600000;
}

/** Overdue = due before the start of today (Pacific). Due today is not overdue; no due date never. */
export function isOverdueDue(dueDate: string | undefined | null, nowMs: number): boolean {
  return !!dueDate && parseInt(dueDate) < startOfTodayPT(nowMs);
}

// CLIENTS / RELATIONSHIPS / AGREEMENTS STATUS records (and lead/contact records)
// that live in the Tony, Josh and Rob lists carry these custom fields; real
// tasks do not. Such a record is never a task.
export const RECORD_FIELD_NAMES = [
  "Relationship Owner",
  "Delivery Owner",
  "Key People + Path",
  "Email Address",
  "Other Agreement Status",
  "Other Agreement Name",
  "NDA",
];
export const RECORD_HOLDER_LIST_IDS = ["901115441187", "901114764205", "901115370773"];

export function isRecordField(c: { name?: string; value?: unknown }): boolean {
  return (
    !!c.name &&
    RECORD_FIELD_NAMES.includes(c.name) &&
    c.value !== null &&
    c.value !== undefined &&
    c.value !== "" &&
    !(Array.isArray(c.value) && c.value.length === 0)
  );
}

export function isRecordTask(t: {
  list?: { id: string };
  custom_fields?: Array<{ name?: string; value?: unknown }>;
}): boolean {
  if (!t.list?.id || !RECORD_HOLDER_LIST_IDS.includes(t.list.id)) return false;
  return (t.custom_fields ?? []).some(isRecordField);
}
