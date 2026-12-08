// Scheduled jobs report their own failures in Slack (#webmaster, tagging Chit)
// and leave a heartbeat so a job that never ran can be spotted.
// Nothing here may throw: an alert problem must never break the job itself.

const SLACK_API = "https://slack.com/api/chat.postMessage";
export const ALERT_CHANNEL = "C08BWDAL1MX"; // #webmaster
export const ALERT_TAG = "<@U0ARFNDRMDJ>"; // Chit (R17)
export const HEARTBEAT_PREFIX = "job-heartbeat:";

function errorText(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.slice(0, 500);
}

/** Alert text for a failed job. Never includes secrets: only the job name, error and context. */
export function failureMessage(
  jobName: string,
  error: unknown,
  context?: Record<string, unknown> | string,
): string {
  let ctx = "";
  if (context !== undefined) {
    ctx =
      typeof context === "string"
        ? context
        : Object.entries(context)
            .map(([k, v]) => `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`)
            .join(", ");
  }
  return (
    `${ALERT_TAG} VCoS job failed: ${jobName}\n` +
    `Error: ${errorText(error)}` +
    (ctx ? `\nContext: ${ctx.slice(0, 500)}` : "")
  );
}

/** Post the failure to #webmaster. Never throws; if Slack fails it logs to the console. */
export async function notifyFailure(
  jobName: string,
  error: unknown,
  context?: Record<string, unknown> | string,
): Promise<void> {
  const text = failureMessage(jobName, error, context);
  console.error(`[job-alert] ${jobName} failed:`, errorText(error));
  try {
    const token = process.env.SLACK_BOT_TOKEN;
    if (!token) {
      console.error("[job-alert] SLACK_BOT_TOKEN missing, alert not sent:", text);
      return;
    }
    const res = await fetch(SLACK_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel: ALERT_CHANNEL, text }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      console.error(
        `[job-alert] Slack refused the alert for ${jobName}: ${data.error ?? res.status}`,
      );
    }
  } catch (slackError) {
    console.error(
      `[job-alert] Slack failed while alerting for ${jobName}:`,
      errorText(slackError),
    );
  }
}

/** Heartbeat: last run time and result per job, in the existing vcos_api_cache table. Never throws. */
export async function recordRun(jobName: string, ok: boolean): Promise<void> {
  try {
    const { recordSuccess } = await import("./api-cache");
    await recordSuccess(`${HEARTBEAT_PREFIX}${jobName}`, {
      ok,
      at: new Date().toISOString(),
    });
  } catch (e) {
    console.error(`[job-alert] heartbeat for ${jobName} not saved:`, errorText(e));
  }
}

/**
 * Run a scheduled job's work. A thrown error or a 4xx/5xx Response counts as a
 * failure: alert in Slack, write the heartbeat, and still return a Response.
 */
export async function runJob(
  jobName: string,
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    const res = await work();
    if (res.status >= 400) {
      await notifyFailure(jobName, `HTTP ${res.status}`, {
        body: (await res.clone().text().catch(() => "")).slice(0, 300),
      });
      await recordRun(jobName, false);
    } else {
      await recordRun(jobName, true);
    }
    return res;
  } catch (e) {
    await notifyFailure(jobName, e);
    await recordRun(jobName, false);
    return new Response(`${jobName} failed`, { status: 500 });
  }
}
