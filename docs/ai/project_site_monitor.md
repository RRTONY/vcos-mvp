# Site monitor (Dec 2026)

**What it checks:** each site in `monitor/sites.json` (override with `MONITOR_SITES`) is opened with Playwright (`monitor/checks.spec.ts`): page loads, console errors, failed requests. `monitor/report.ts` reads `monitor/results.json`, alerts Slack (#webmaster, tagging Chit) and stores the run.

**Where runs are stored:** table `vcos_api_cache`, source `site-monitor` (one latest run). Stale after 26h. Shown in the Websites section of `/systems`.

**`/api/site-monitor`:** GET = cron secret or owner/admin session. POST = cron secret only (the monitor stores its run). Body capped at 64 KB.

**Env names (never values):** `CRON_SECRET`, `MONITOR_SITES`, `VCOS_URL` (where to POST), `SLACK_BOT_TOKEN`, `NEXT_PUBLIC_URL`, `URL`.

**npm scripts:** `monitor` (checks, then report + alert), `monitor:dry` (same, no Slack/store), `monitor:selftest` (against `monitor/fixtures`), `typecheck`.
`playwright test; node monitor/report.ts` uses `;` on purpose: the report and alert must still run when checks fail.

**tsconfig:** `allowImportingTsExtensions` stays on. `lib/*.ts` files import each other with `.ts` so Node can run them directly (tests, `monitor/report.ts`); without it `tsc` fails with TS5097.
