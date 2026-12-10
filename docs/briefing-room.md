# Briefing Room in VCoS (now the Command Centre)

CEO Command Centre for the Monday and Thursday team meetings, at `/command-centre/<tab>`
(2026-11-28, Darryl's handoff phase 1). The top bar switches between the two workspaces
(`components/WorkspaceSwitch.tsx`, `lib/workspace.ts`): navy "Visual Chief of Staff" and teal
"Command Centre"; the last one used is remembered (`localStorage` `vcos.workspace`) and reopened
when someone lands on `/`. Tabs are real addresses (`overview`, `email-audit`, `decisions`,
`meeting-log`, `what-changed`, `questions`, `history`); the page itself renders in
`app/command-centre/layout.tsx` so data survives tab changes. Old `/briefing` and
`/briefing?tab=<id>` links 308-redirect to the matching tab (`next.config.js`).

## How it is wired

| Piece | File |
|---|---|
| Page (native React, VCoS design system) | `components/briefing/BriefingRoom.tsx`, routed by `app/command-centre/` |
| Tabs and detail panel | `components/briefing/*` |
| Data loading, 60 s refresh, saves | `hooks/useBriefing.ts` |
| Status, ordering, "what changed" logic | `lib/briefing-view.ts` |
| Data API | `app/api/briefing/route.ts` |
| Store + permission rules | `lib/briefing.ts` |
| Table | `scripts/briefing-room-schema.sql` (`briefing_docs`) |
| One-time import from the Artifact export | `scripts/briefing-import.mjs` |

The page refreshes every 60 seconds, when the browser tab regains focus, and right after each save.

## Who can do what

- **Team (every signed-in VCoS user)**: edit data, save Status/Comments, add questions.
- **Tony** (`BRIEFING_VIEW_ONLY_USERNAMES` in `lib/constants.ts`): view only, plus answering questions.
- **Scheduled jobs** (`x-briefing-key` header = `BRIEFING_API_KEY`): read and write everything, except
  `teamNote`, `teamNoteBy` and `teamNoteAt`, which belong to the team. When a job replaces an entry
  with `set`, those fields (and `cuSyncedNote` / `cuSyncedAt` unless the job sends new ones) are carried over.
  Only jobs can write `cuSyncedNote` / `cuSyncedAt`.

## API for the scheduled jobs

Base URL: `https://<vcos-host>/api/briefing`, header `x-briefing-key: <BRIEFING_API_KEY>`.

```
GET  ?collection=entries&meetingId=2026-10-22      → { docs: [{ id, data }] }
GET  ?collection=meetings                          → every meeting record
GET  ?collection=entries&id=2026-10-22_c01         → { doc: { id, data } | null }
POST { "op": "set",    "collection": "meetings", "id": "2026-10-22", "data": { ... } }
POST { "op": "update", "collection": "entries",  "id": "2026-10-22_c01", "data": { "cuSyncedNote": "...", "cuSyncedAt": 1760000000000 } }
POST { "op": "add",    "collection": "questions", "data": { ... } }        → { id }
POST { "op": "delete", "collection": "log", "id": "2026-10-22_l03" }
```

Collections and fields are exactly those in the handoff README (meetings, entries, audit, log,
waiting, questions), plus checkins and reminderLog (written by lib/briefing.ts). Meeting ids are the meeting date, `YYYY-MM-DD`; every other document carries `meetingId`.

## Go-live checklist

1. Run `scripts/briefing-room-schema.sql` in the Supabase SQL editor.
2. Import the current data: `node scripts/briefing-import.mjs <export-dir>`.
3. Set `BRIEFING_API_KEY` in Netlify (and `.env` locally) and give the same value to the scheduled jobs.
4. Point the prepare, refresh and ClickUp-sync jobs at the API above; change the link in the
   #rr-internal notices to `https://<vcos-host>/briefing`.
5. Test: save a team note, refresh, confirm the ClickUp sync posts exactly one comment on the right record.

## API for the scheduled jobs (2026-11-28, handoff docs/03 section 4)

`/api/briefing` (`app/api/briefing/route.ts`, `lib/briefing.ts`):

- **Sign-in:** `x-briefing-key: <BRIEFING_API_KEY>` or `Authorization: Bearer <CC_SERVICE_TOKEN>`
  (`lib/briefing-auth.ts`, constant-time compare, used by `middleware.ts` too). Either makes the
  caller the "service" actor: it can never write `teamNote`/`teamNoteBy`/`teamNoteAt`.
- **Versions:** every doc in a GET has `version` (the row's `updated_at`, exactly as stored).
  A write with `if_version` only happens if the doc is still at that version; `null` means
  "must not exist yet". Otherwise **409** `{ error: "Version conflict", version: <current> }`.
  The condition is in the database update itself (`.eq("updated_at", ifVersion)`), so two writers
  on the same version can't both win. Writes without `if_version` behave as before.
- **Batch:** `{ op: "batch", writes: [...] }`, 1 to 50 writes, run in order, **not a
  transaction**: `results[i]` says whether each write happened (`{ ok, id, version }` or
  `{ ok: false, status, error, version? }`).
- Self-test (fake table, never touches Supabase): `node scripts/briefing-versions.selftest.mjs`.
- `CC_SERVICE_TOKEN` must be set in Netlify (and `.env` locally) before the jobs can use Bearer.

## Phase 3: Dashboard block and Company goals (2026-12-02)

Darryl's handoff (`vcos-command-centre-handoff`, docs/01 §2 and §3, docs/06 phase 3).

- **`GET /api/briefing/overview`** (`app/api/briefing/overview/route.ts`, `lib/briefing-overview.ts`):
  counts by health, emails with no reply / late, open questions for the meeting, the top 4 entries
  (`byEntryRank`) and the top 4 `noreply` audit rows (oldest first). It summarises the record the
  Command Centre opens by default (newest meeting by date) using `lib/briefing-view.ts`, so the
  numbers always match the Command Centre page. Signed-in users or the service key (allowed in
  `middleware.ts`). Read-only.
- **Dashboard** (`components/dashboard/CeoCommandCentre.tsx`, `WeekCards.tsx`): teal "CEO Command
  Centre" block on both the admin and the normal Dashboard (shown to everyone: Darryl's open
  decision 1 is still open), "This week" heading, an "Open tasks" tile, and the cards Overdue by
  owner (ClickUp per person), Coming up (next 7 days, PT) and Connected systems
  (`/api/cache-health?include=analytics`; the `include` row is read-only and not on the Systems page).
- **Company goals** moved off both Dashboards to Command Centre > Overview
  (`components/briefing/CompanyGoals.tsx`): one tile per goal with the `okrStatus()` pill
  (On track 70%+, Watch 40 to 69%, Behind under 40%). The owner can still update goals there.
- Not in phase 3: the "I have no questions" button and check-in chips (phase 4, check-ins).
- Until the phase 7 import, the newest VCoS record is 2026-10-19, so the block shows that record.

## Phase 4: Questions for Tony always open, check-ins (2026-12-02)

Darryl's handoff (docs/01 §4, docs/02 "questions" + "checkins", docs/06 phase 4).

- **Next meeting:** `lib/cycle.ts` (Darryl's file, unchanged; his self-test passes 16/16). It
  prefers a `meetings` record with `status: "upcoming"` (so a moved meeting is respected), else the
  regular Monday / Thursday rule. The meeting flips at 12:00 PT on the meeting day.
- **Questions are always open.** No closing time, no countdown, no "late" label (old questions
  keep their `late` field; it is no longer shown). `POST /api/briefing/questions` saves a question
  for the next meeting with `who` (first name) and `whoKey` (login) from the sign-in, `urgent`,
  `late: false`, and flips the asker's check-in to `asked`. Viewers (Tony) can't ask, only answer.
- **Carry-over:** the open list is `openQuestionsUpTo(questions, nextId)` in `lib/briefing-view.ts`
  (unanswered, for the next meeting or earlier). Used by the tab badge, the Questions tab and
  `/api/briefing/overview` (`counts.openQuestions`).
- **Check-ins** (`lib/checkins.ts`, `app/api/briefing/checkins/route.ts`): collection `checkins`,
  doc id `<meetingId>_<login>`, `{ meetingId, userKey, name, status: asked|none, source, count, at }`.
  "asked" is sticky. The general `/api/briefing` route refuses writes to `checkins` (nobody can
  record someone else's). Roster = active team members with `files_report` and a VCoS login,
  except owners (`tony`, `ramprate`). Admins see everyone's status on the Questions tab.
- **"I have no questions":** on the Questions tab (always) and on the Dashboard block (only during
  the reminder window, `showDashboardStrip`, until the person has answered).
- Not in phase 4: the Slack DM to Tony for "Needs an answer before the meeting" (phase 6,
  reminders), the report prompt and the Wednesday pop-up (phase 5).

## Phase 5: "Any questions for Tony?" prompts (2026-12-02)

Darryl's handoff (docs/01 §5-6, wording docs/05). All use `promptMode()` from `lib/cycle.ts`, the
person's check-in (`hooks/useCheckins.ts`) and only show to people on the check-in roster
(`inRoster` from `GET /api/briefing/checkins`).

- **After the weekly report** (`app/submit/page.tsx` + `components/briefing/QuestionPrompt.tsx`
  variant "report"): card above the success message, Friday 00:00 to Monday 12:00 PT for the
  Monday meeting, only when you submit **your own** report (an admin filing for someone else would
  otherwise record their own check-in for it). "No questions this week" records `none`
  (source `report`); "Yes" opens the Questions tab.
- **Wednesday pop-up** (`components/briefing/WednesdayCheckin.tsx`, mounted in `AppShell`):
  Wednesday 00:00 to Thursday 12:00 PT (follows a moved meeting), until answered. Not shown on the
  Questions tab. Only answering closes it, plus an admin-only Skip that records nothing and lasts
  for the browser session (`sessionStorage`).
- **Dashboard banner** (`components/dashboard/CheckinBanner.tsx`, both Dashboards): the same
  window, non-blocking, until answered.
- Test trick: Playwright's `page.clock.setFixedTime()` moves the browser into the window; the
  server's next meeting comes from the real date.

## Phase 6: Slack reminders (2026-12-02)

Darryl's handoff (docs/04, wording docs/05). `lib/question-reminders.ts`, run every 15 min by
`netlify/functions/question-reminders.ts` → `POST /api/cron/question-reminders` (x-cron-secret,
must be non-empty).

- **Slots** (`SLOTS`, Pacific, offsets from the meeting DATE so a moved meeting moves them):
  Monday meeting: Fri 9:00 channel post, Sun 17:00 nudge DM, Mon 8:30 last-call DM. Thursday
  meeting: Wed 9:00 channel post, Wed 15:00 nudge DM, Thu 8:30 last-call DM. A slot is due for the
  15 minutes after its time. DMs only to roster people with no check-in for that meeting.
- **Once only:** `reminderLog` doc `<meetingId>_<slotId>` after a real send (general route refuses
  writes to it).
- **Off by default:** nothing is sent unless `QUESTION_REMINDERS_SEND=true`. Otherwise every
  message goes to the function log only and nothing is logged as sent.
- **Urgent questions:** "Needs an answer before the meeting" DMs `TONY_SLACK_USER_ID` from
  `POST /api/briefing/questions` (same send switch; never fails the question).
- **"I have none" button:** `POST /api/slack/interactivity` (no session; middleware lets it
  through), verified with `SLACK_SIGNING_SECRET` (HMAC, 5-minute window), action `qft_none`,
  records the check-in `none` (source `slack`) and replaces the message.
- **Slack IDs:** `team_members.slack_user_id`, else `users.lookupByEmail`. On 2026-12-02 only 2 of
  9 roster people had a stored id and the bot token lacks `users:read.email` (`missing_scope`),
  so 7 people can't be DMed until the scope is added (and the app reinstalled) or their Slack ids
  are filled in. Bot scopes then: channels:history, channels:read, users:read, chat:write.
- **Preview (admins):** `GET /api/cron/question-reminders?at=<ISO>` shows the meeting, the slots
  due at that time and who would get them. Never sends or writes.
- **To switch on:** set `SLACK_TEAM_CHANNEL`, `TONY_SLACK_USER_ID`, `SLACK_SIGNING_SECRET` (and
  the app's Interactivity URL to `<site>/api/slack/interactivity`), fix the Slack ids, test in a
  private channel, then `QUESTION_REMINDERS_SEND=true`. Darryl then disables his old
  "questions open/closed" notices.

## Phase 7: data move from the old Briefing Room (prepared 2026-12-02, not run)

The old page is Darryl's Claude artifact (https://claude.ai/artifact/RpqyoRmSF8asMXyrDZszfg); its
database can be read with Claude's ArtifactData tool (list each collection with `out_dir`), which
writes one `<id>.json` per document: exactly the format `scripts/briefing-import.mjs` reads. The
tool also writes empty hidden marker files (`.<id>.json,by-others`); the import skips them.

**Dry run, 2026-12-02** (export vs VCoS, read-only):

| Collection | Old page | VCoS now | New to VCoS | Same | Different |
| --- | ---: | ---: | ---: | ---: | ---: |
| meetings | 14 (Oct 15 to Nov 30) | 2 | 12 | 2 | 0 |
| entries | 792 | 39 | 753 | 39 | 0 |
| audit | 339 | 20 | 319 | 20 | 0 |
| log | 379 | 32 | 355 | 24 | 0 (8 VCoS-only Fireflies rows, kept) |
| waiting | 405 | 10 | 395 | 10 | 0 |
| questions | 60 | 15 | 45 | 15 | 0 |

Nothing in VCoS differs from the old page, so the import only adds. Leave out `waiting/w25..w27`
(no meetingId). The import upserts by (collection, id) and never deletes.

**Import run 2026-12-02 (Chit's yes):** only the records new to VCoS (12 meetings, 753 entries,
319 audit, 355 log, 392 waiting, 45 questions; w25..w27 left out), tagged `updated_by =
"Artifact import"`. After: 14 meetings, 792 entries, 339 audit, 387 log (incl. 8 VCoS Fireflies
rows), 402 waiting, 60 questions; newest record Nov 30 with 88 entries, same as the old page. 41
questions are still "open" on the old data (many likely answered in the meeting but never marked):
with carry-over (phase 4) they all show as open until someone marks them answered.

**Cut-over (with Darryl):**
1. Darryl pauses his Claude scheduled tasks (prepare, refresh, digest, ClickUp sync).
2. Re-export all six collections from the artifact (the data changes daily; don't reuse an old
   export) and re-run the dry-run comparison. Anything "Different" means someone edited in VCoS:
   check before importing (`teamNote*` and `cuSynced*` must not be lost).
3. `node scripts/briefing-import.mjs <export-dir>` (remove w25..w27 first).
4. Check VCoS: meeting picker shows Nov 30 as newest; Overview counts match the old page; the CEO
   block shows the Nov 30 record; Questions shows the carried-over open ones.
5. Darryl points the tasks at VCoS (`Authorization: Bearer CC_SERVICE_TOKEN`, base URL
   `https://vcos-ramprate.netlify.app/api/briefing`), updates the digest query to
   `status == "open" && meetingId <= today` (carry-over), and stops using `questionsDue`.
6. One full cycle (prepare, refresh, digest) against VCoS, then he retires the old page and his
   two old Slack notices, and replaces old links with `/command-centre/overview`.
