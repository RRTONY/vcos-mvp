// Netlify cron runs in UTC and does not follow daylight saving. A job that must
// run at a Pacific wall-clock hour is scheduled at both UTC hours that can be
// that hour (PDT and PST) and calls this to skip the wrong one. Same approach as
// ramprate.com's daily report (ramprate-ui netlify/functions/daily-report.mts).

export const PACIFIC_TZ = "America/Los_Angeles";

/** The hour (0-23) on a Pacific clock at `now`. */
export function pacificHour(now: Date = new Date()): number {
  const h = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return parseInt(h, 10);
}

/** True when a Pacific clock shows `hour` at `now`. */
export function isPacificHour(hour: number, now: Date = new Date()): boolean {
  return pacificHour(now) === hour;
}
