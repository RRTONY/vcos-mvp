# Heartbeat finance page (2026-12-10, phase 1)

Sam asked for a finance "heartbeat" in VCoS. Phase 1 reads QuickBooks Online, read only.

- **Who sees it:** the owner, plus usernames in `HEARTBEAT_ALLOWED_USERS` (comma list). Empty list =
  owner only. Admins are NOT included (not `isManager`). Checked on the server in `/heartbeat`,
  `GET /api/heartbeat` and `POST /api/heartbeat/refresh` (`lib/heartbeat/access.ts`). The nav link
  only shows for allowed users (`/api/auth/me` returns `heartbeat`).
- **Cards:** Software spend, Cash, P&L, Receivables, Payables, plus placeholders BILL.com, Payroll
  (Gusto), Banks and cards, Subscription Register. Each shows source, period, last sync.
  `null` = "Not measured"; last sync over 24h = "Stale"; else "Fresh" (`lib/heartbeat/freshness.ts`).
- **QuickBooks (`lib/heartbeat/qbo-client.ts`):** GET only, on an allow-list of reports
  (ProfitAndLoss, ProfitAndLossDetail, BalanceSheet, CashFlow, AgedReceivables, AgedPayables).
  The only POST is the OAuth token refresh to Intuit. Intuit rotates refresh tokens: the newest is
  saved AES-256-GCM encrypted (key `HEARTBEAT_TOKEN_KEY`) in `vcos_api_cache`, source
  `heartbeat:qbo:token`, and preferred over `QBO_REFRESH_TOKEN`. Missing config = "not configured",
  the page shows Not measured. Tokens are never logged.
- **Stored (existing `vcos_api_cache`, no new table):** `heartbeat:qbo:summary` (cash, net income,
  AR, AP totals) and `heartbeat:qbo:software-spend` (monthly totals + top vendors). No account
  numbers, no raw transactions.
- **Software spend:** accounts whose name matches `HEARTBEAT_SOFTWARE_ACCOUNTS` (default
  `software|subscription|saas|dues`).
- **Refresh:** `netlify/functions/heartbeat-refresh.ts` every 6h calls `POST /api/heartbeat/refresh`
  with `x-cron-secret`.
- **Env (also set in Netlify):** `HEARTBEAT_ALLOWED_USERS`, `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`,
  `QBO_REALM_ID`, `QBO_REFRESH_TOKEN`, `QBO_ENVIRONMENT` (sandbox|production), `HEARTBEAT_TOKEN_KEY`,
  `HEARTBEAT_SOFTWARE_ACCOUNTS`.
- **Tests:** `scripts/heartbeat.selftest.mjs` (in `npm test`).
