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
- **Connect QuickBooks (owner only):** nobody copies tokens. The owner clicks "Connect QuickBooks" (or
  "Reconnect") on `/heartbeat`. `GET /api/heartbeat/qbo/connect` (role `owner` only, 403 otherwise; not
  `canSeeHeartbeat`) sets a random state in a 10-minute httpOnly Secure SameSite=Lax cookie and redirects to
  Intuit (`scope com.intuit.quickbooks.accounting`). `GET /api/heartbeat/qbo/callback` (owner only) checks the
  state (timingSafeEqual, then clears the cookie), rejects a `realmId` other than `QBO_REALM_ID`, exchanges the
  code at the Intuit token URL and saves ONLY the refresh token, AES-256-GCM encrypted, to `heartbeat:qbo:token`
  (the store the client already reads). It then redirects to `/heartbeat?qbo=connected` or
  `?qbo=error&reason=<code>`. Tokens are never logged or returned. Logic: `lib/heartbeat/qbo-connect.ts`.
  Needs `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`, `QBO_REALM_ID`, `HEARTBEAT_TOKEN_KEY`, and the site URL
  (`NEXT_PUBLIC_URL` or `URL`). **Chit must add this Redirect URI in the Intuit app (Keys and credentials,
  for sandbox and production):** `<site URL>/api/heartbeat/qbo/callback`.
- **Tests:** `scripts/qbo-connect.selftest.mjs` (in `npm test`).
- `/systems` QuickBooks row is live from the Heartbeat cache rows (status and time only, never figures); a saved admin override still wins. See `lib/qbo-status.ts`.
