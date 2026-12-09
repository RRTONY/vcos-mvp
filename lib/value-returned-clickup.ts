// Read-only ClickUp job for the Value Returned page. Counts records in the
// "Clients & Pipeline" lists (CLIENTS, RELATIONSHIPS, AGREEMENTS STATUS) by
// status and owner, and tasks closed in the last 7 / 30 days in the nine
// personal lists. Only GET requests; the one write is the vcos_api_cache row.
import { CLICKUP_PERSONAL_TASK_LISTS, CLICKUP_WORKSPACE_ID } from "@/lib/constants";

export const VALUE_RETURNED_CLICKUP_SOURCE = "value-returned-clickup";
const BASE = "https://api.clickup.com/api/v2";
const DAY_MS = 864e5;

/** Space "Clients & Pipeline" (id 90114277642). */
export const PIPELINE_LISTS = [
  { id: "901114417741", name: "CLIENTS" },
  { id: "901114417779", name: "RELATIONSHIPS" },
  { id: "901115385414", name: "AGREEMENTS STATUS" },
] as const;

export interface CUItem {
  status?: { status?: string; type?: string };
  assignees?: { username?: string }[];
  date_done?: string | null;
  date_closed?: string | null;
  list?: { id?: string };
}

export interface ListCounts {
  id: string;
  name: string;
  total: number;
  byStatus: Record<string, number>;
  byOwner: Record<string, number>;
}

export interface ClosedCounts {
  last7: number;
  last30: number;
  byOwner: Record<string, { last7: number; last30: number }>;
}

export interface ValueReturnedClickUp {
  space: string;
  lists: ListCounts[];
  closed: ClosedCounts;
  period: string;
  requests: number;
}

const bump = (o: Record<string, number>, k: string) => {
  o[k] = (o[k] ?? 0) + 1;
};

/** Count records by status and by owner. A record with several assignees counts once for each. */
export function countRecords(list: { id: string; name: string }, tasks: CUItem[]): ListCounts {
  const byStatus: Record<string, number> = {};
  const byOwner: Record<string, number> = {};
  for (const t of tasks) {
    bump(byStatus, (t.status?.status ?? "no status").trim().toLowerCase() || "no status");
    const owners = (t.assignees ?? []).map((a) => a.username).filter((u): u is string => !!u);
    if (owners.length === 0) bump(byOwner, "Unassigned");
    else for (const o of owners) bump(byOwner, o);
  }
  return { id: list.id, name: list.name, total: tasks.length, byStatus, byOwner };
}

/** Tasks closed in the last 7 / 30 days, credited to the owner of the personal list they sit in. */
export function countClosed(tasks: CUItem[], now: number): ClosedCounts {
  const ownerOf = new Map<string, string>(CLICKUP_PERSONAL_TASK_LISTS.map((l) => [l.id, l.owner]));
  const out: ClosedCounts = { last7: 0, last30: 0, byOwner: {} };
  for (const t of tasks) {
    const done = Number(t.date_done ?? t.date_closed ?? 0);
    if (!Number.isFinite(done) || done <= 0) continue;
    const age = now - done;
    if (age < 0 || age > 30 * DAY_MS) continue;
    const owner = ownerOf.get(t.list?.id ?? "") ?? "Other";
    const row = (out.byOwner[owner] ??= { last7: 0, last30: 0 });
    out.last30++;
    row.last30++;
    if (age <= 7 * DAY_MS) {
      out.last7++;
      row.last7++;
    }
  }
  return out;
}

export interface BuildOptions {
  apiKey: string;
  teamId?: string;
  now?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** requests allowed per rolling minute; ClickUp's limit is 100 */
  perMinute?: number;
}

export async function buildValueReturnedClickUp(opts: BuildOptions): Promise<ValueReturnedClickUp> {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const nowFn = () => (opts.now !== undefined ? opts.now : Date.now());
  const teamId = opts.teamId ?? CLICKUP_WORKSPACE_ID;
  const cap = opts.perMinute ?? 90; // stay under 100 a minute
  const sent: number[] = [];
  let requests = 0;

  async function get(url: string): Promise<{ tasks?: CUItem[]; last_page?: boolean }> {
    for (let attempt = 0; ; attempt++) {
      // rolling-minute throttle (real clock; tests pass a no-op sleep)
      for (;;) {
        const t = Date.now();
        while (sent.length && t - sent[0] >= 60_000) sent.shift();
        if (sent.length < cap) break;
        await sleep(60_000 - (t - sent[0]) + 50);
      }
      sent.push(Date.now());
      requests++;
      const res = await doFetch(url, { method: "GET", headers: { Authorization: opts.apiKey }, cache: "no-store" });
      if (res.status === 429 && attempt < 3) {
        const ra = Number(res.headers.get("Retry-After"));
        await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** attempt);
        continue;
      }
      if (!res.ok) throw new Error(`ClickUp ${res.status}`);
      return res.json();
    }
  }

  async function allPages(base: string): Promise<CUItem[]> {
    const all: CUItem[] = [];
    for (let page = 0; page < 60; page++) {
      const d = await get(`${base}&page=${page}`);
      const tasks = d.tasks ?? [];
      all.push(...tasks);
      if (d.last_page === true || tasks.length === 0) break;
    }
    return all;
  }

  const lists: ListCounts[] = [];
  for (const l of PIPELINE_LISTS) {
    const tasks = await allPages(`${BASE}/list/${l.id}/task?include_closed=true&subtasks=true&include_timl=true`);
    lists.push(countRecords(l, tasks));
  }

  const now = nowFn();
  const ids = CLICKUP_PERSONAL_TASK_LISTS.map((l) => `list_ids[]=${l.id}`).join("&");
  const closedTasks = await allPages(
    `${BASE}/team/${teamId}/task?include_closed=true&subtasks=true&date_done_gt=${now - 30 * DAY_MS}&${ids}`,
  );
  const closed = countClosed(closedTasks, now);
  return {
    space: "Clients & Pipeline",
    lists,
    closed,
    period: "records: all statuses at fetch; closed tasks: last 7 and 30 days, nine personal lists",
    requests,
  };
}
