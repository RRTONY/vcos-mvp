// QuickBooks Online, read only. Accounting data is fetched with GET and only the
// allow-listed report paths. The one POST in this file is the OAuth token refresh
// to Intuit. Tokens are never logged. Missing config returns "not_configured".
import { decryptToken, encryptToken } from "./token-crypto";

export const ALLOWED_REPORTS = [
  "ProfitAndLoss",
  "ProfitAndLossDetail",
  "BalanceSheet",
  "CashFlow",
  "AgedReceivables",
  "AgedPayables",
] as const;
export type ReportName = (typeof ALLOWED_REPORTS)[number];

export const TOKEN_SOURCE = "heartbeat:qbo:token";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";

export type QboResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "not_configured" | "error"; message: string };

export interface QboEnv {
  QBO_CLIENT_ID?: string;
  QBO_CLIENT_SECRET?: string;
  QBO_REALM_ID?: string;
  QBO_REFRESH_TOKEN?: string;
  QBO_ENVIRONMENT?: string;
  HEARTBEAT_TOKEN_KEY?: string;
}

/** Where the newest (rotated) refresh token is kept: an encrypted blob. */
export interface TokenStore {
  load(): Promise<string | null>;
  save(blob: string): Promise<void>;
}

export interface QboDeps {
  env?: QboEnv;
  fetchImpl?: typeof fetch;
  store?: TokenStore;
}

export function isConfigured(env: QboEnv): boolean {
  return !!(env.QBO_CLIENT_ID && env.QBO_CLIENT_SECRET && env.QBO_REALM_ID && (env.QBO_REFRESH_TOKEN || env.HEARTBEAT_TOKEN_KEY));
}

export function apiBase(env: QboEnv): string {
  return env.QBO_ENVIRONMENT === "production"
    ? "https://quickbooks.api.intuit.com"
    : "https://sandbox-quickbooks.api.intuit.com";
}

async function getRefreshToken(env: QboEnv, store?: TokenStore): Promise<string | null> {
  if (store && env.HEARTBEAT_TOKEN_KEY) {
    const blob = await store.load().catch(() => null);
    if (blob) {
      const t = decryptToken(blob, env.HEARTBEAT_TOKEN_KEY);
      if (t) return t; // the saved token is newer than the env one
    }
  }
  return env.QBO_REFRESH_TOKEN ?? null;
}

async function getAccessToken(d: Required<Pick<QboDeps, "env" | "fetchImpl">> & { store?: TokenStore }): Promise<QboResult<string>> {
  const { env, fetchImpl, store } = d;
  const refresh = await getRefreshToken(env, store);
  if (!env.QBO_CLIENT_ID || !env.QBO_CLIENT_SECRET || !refresh)
    return { ok: false, reason: "not_configured", message: "QuickBooks is not configured" };
  const basic = Buffer.from(`${env.QBO_CLIENT_ID}:${env.QBO_CLIENT_SECRET}`).toString("base64");
  try {
    // The only non-GET call: OAuth token refresh.
    const res = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }).toString(),
    });
    if (!res.ok) return { ok: false, reason: "error", message: `QuickBooks token refresh failed (${res.status})` };
    const j = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!j.access_token) return { ok: false, reason: "error", message: "QuickBooks returned no access token" };
    if (j.refresh_token && j.refresh_token !== refresh && store && env.HEARTBEAT_TOKEN_KEY) {
      await store.save(encryptToken(j.refresh_token, env.HEARTBEAT_TOKEN_KEY)).catch(() => {});
    }
    return { ok: true, data: j.access_token };
  } catch {
    return { ok: false, reason: "error", message: "QuickBooks token refresh failed" };
  }
}

/** One QBO session: one token refresh, then GET-only report reads. */
export async function openQbo(deps: QboDeps = {}) {
  const env: QboEnv = deps.env ?? (process.env as QboEnv);
  const fetchImpl = deps.fetchImpl ?? fetch;
  if (!isConfigured(env)) {
    return { ok: false as const, reason: "not_configured" as const, message: "QuickBooks is not configured" };
  }
  const tok = await getAccessToken({ env, fetchImpl, store: deps.store });
  if (!tok.ok) return tok;
  const access = tok.data;
  return {
    ok: true as const,
    async report<T = unknown>(name: ReportName, params: Record<string, string> = {}): Promise<QboResult<T>> {
      if (!(ALLOWED_REPORTS as readonly string[]).includes(name))
        return { ok: false, reason: "error", message: "Report not allowed" };
      const qs = new URLSearchParams({ minorversion: "70", ...params }).toString();
      try {
        const res = await fetchImpl(`${apiBase(env)}/v3/company/${env.QBO_REALM_ID}/reports/${name}?${qs}`, {
          method: "GET",
          headers: { Authorization: `Bearer ${access}`, Accept: "application/json" },
        });
        if (!res.ok) return { ok: false, reason: "error", message: `QuickBooks ${name} failed (${res.status})` };
        return { ok: true, data: (await res.json()) as T };
      } catch {
        return { ok: false, reason: "error", message: `QuickBooks ${name} failed` };
      }
    },
  };
}
