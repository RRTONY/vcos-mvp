// Copied from Darryl's Command Centre handoff (code/lib/cycle.ts), unchanged.
// Meeting-cycle logic. Pure functions, Pacific time, no dependencies.
// Used by the API (which meeting does a new question belong to), the prompts (when to show them)
// and the reminder job (which slots are due).

export const TZ = "America/Los_Angeles";

export type MeetingKind = "Monday" | "Thursday";
export interface MeetingRef {
  id: string;            // YYYY-MM-DD, same as the date
  date: string;          // YYYY-MM-DD (Pacific)
  kind: MeetingKind;     // the regular slot, even if the meeting moved
  status?: "upcoming" | "past";
}
export interface PT { date: string; dow: number; hour: number; minute: number }

/** Current Pacific date, weekday (0 = Sunday) and clock time. */
export function pacificNow(d: Date = new Date()): PT {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, dow: dowOf(date), hour: Number(get("hour")) % 24, minute: Number(get("minute")) };
}

export function dowOf(date: string): number {
  return new Date(date + "T12:00:00Z").getUTCDay();
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Compare a Pacific date and clock time with another: negative, 0, positive. */
function cmp(a: { date: string; hour: number; minute: number }, b: { date: string; hour: number; minute: number }) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute);
}

/** The meeting flips to the next one at this Pacific hour on the meeting day. */
export const MEETING_DAY_CUTOFF_HOUR = 12;

/**
 * The next meeting the team should ask questions for.
 * Prefers meetings records with status "upcoming" (so a moved meeting, like Thu Nov 26 -> Fri Nov 27, is respected);
 * falls back to the regular Monday and Thursday rule.
 */
export function nextMeeting(meetings: MeetingRef[], now: PT = pacificNow()): MeetingRef {
  const live = meetings
    .filter((m) => m.status === "upcoming")
    .filter((m) => cmp({ date: m.date, hour: MEETING_DAY_CUTOFF_HOUR, minute: 0 }, now) > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (live.length) return live[0];

  let date = now.date;
  if ((dowOf(date) === 1 || dowOf(date) === 4) && now.hour >= MEETING_DAY_CUTOFF_HOUR) date = addDays(date, 1);
  while (dowOf(date) !== 1 && dowOf(date) !== 4) date = addDays(date, 1);
  return { id: date, date, kind: dowOf(date) === 1 ? "Monday" : "Thursday", status: "upcoming" };
}

/** Days before the meeting date that the question window opens. Monday meeting: Friday (3). Thursday: Wednesday (1). */
export const WINDOW_START_DAYS: Record<MeetingKind, number> = { Monday: 3, Thursday: 1 };

/** The "prompt window": from 00:00 on the opening day until 12:00 on the meeting day. Questions themselves are open all the time. */
export function promptWindow(m: MeetingRef) {
  return {
    start: { date: addDays(m.date, -WINDOW_START_DAYS[m.kind]), hour: 0, minute: 0 },
    end: { date: m.date, hour: MEETING_DAY_CUTOFF_HOUR, minute: 0 },
  };
}

export function inPromptWindow(m: MeetingRef, now: PT = pacificNow()): boolean {
  const w = promptWindow(m);
  return cmp(now, w.start) >= 0 && cmp(now, w.end) < 0;
}

export type PromptMode = "report" | "wednesday" | "none";

/**
 * Which blocking prompt, if any, to show this person right now.
 * - "report": they just submitted the weekly report during a Monday-meeting window.
 * - "wednesday": app-open modal during a Thursday-meeting window.
 * Always "none" if they already have a check-in for this meeting.
 */
export function promptMode(opts: {
  meeting: MeetingRef; now?: PT; hasCheckin: boolean; justSubmittedReport?: boolean;
}): PromptMode {
  const now = opts.now ?? pacificNow();
  if (opts.hasCheckin || !inPromptWindow(opts.meeting, now)) return "none";
  if (opts.meeting.kind === "Monday") return opts.justSubmittedReport ? "report" : "none";
  return "wednesday";
}

/** Show the non-blocking Dashboard banner whenever the window is open and the person has not answered. */
export function showDashboardStrip(meeting: MeetingRef, hasCheckin: boolean, now: PT = pacificNow()): boolean {
  return !hasCheckin && inPromptWindow(meeting, now);
}

/** Human label: "Monday Nov 30". */
export function meetingLabel(m: MeetingRef): string {
  const d = new Date(m.date + "T12:00:00Z");
  const wd = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const md = d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${wd} ${md}`;
}
