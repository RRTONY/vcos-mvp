// Owner-only "Connect QuickBooks" OAuth flow. The handlers take their inputs
// (role, env, fetch, store) so they can be tested without Intuit or a database.
// Only the refresh token is kept, encrypted. No token is ever logged or returned.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { encryptToken } from "./token-crypto";
import type { QboEnv, TokenStore } from "./qbo-client";

export const STATE_COOKIE = "qbo_oauth_state";
export const STATE_MAX_AGE = 600; // seconds
export const AUTH_URL = "https://appcenter.intuit.com/connect/oauth2";
export const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
export const SCOPE = "com.intuit.quickbooks.accounting";

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_URL ?? env.URL ?? "").replace(/\/$/, "");
}
export const redirectUri = (base: string) => `${base}/api/heartbeat/qbo/callback`;

export function newState(): string {
  return randomBytes(24).toString("hex");
}

export function sameValue(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export type ConnectStart =
  | { ok: true; state: string; url: string }
  | { ok: false; status: number; error: string };

export function startConnect(role: string | null, env: QboEnv & Record<string, string | undefined>): ConnectStart {
  if (role !== "owner") return { ok: false, status: 403, error: "Owner only" };
  const base = siteUrl(env);
  if (!env.QBO_CLIENT_ID || !base) return { ok: false, status: 500, error: "QuickBooks is not configured" };
  const state = newState();
  const qs = new URLSearchParams({
    client_id: env.QBO_CLIENT_ID,
    response_type: "code",
    scope: SCOPE,
    redirect_uri: redirectUri(base),
    state,
  });
  return { ok: true, state, url: `${AUTH_URL}?${qs.toString()}` };
}

export interface CallbackInput {
  role: string | null;
  query: URLSearchParams;
  cookieState: string | null;
  env: QboEnv & Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  store: TokenStore;
}
/** reason is a short code for ?qbo=error&reason=... ; status is the HTTP status for API callers. */
export type CallbackResult = { ok: true } | { ok: false; status: number; reason: string };

export async function finishConnect(i: CallbackInput): Promise<CallbackResult> {
  const { env, query } = i;
  if (i.role !== "owner") return { ok: false, status: 403, reason: "forbidden" };
  if (!sameValue(query.get("state"), i.cookieState)) return { ok: false, status: 400, reason: "bad_state" };
  if (query.get("error")) return { ok: false, status: 400, reason: "denied" };
  const code = query.get("code");
  if (!code) return { ok: false, status: 400, reason: "no_code" };
  if (!env.QBO_REALM_ID || query.get("realmId") !== env.QBO_REALM_ID)
    return { ok: false, status: 400, reason: "wrong_company" };
  const base = siteUrl(env);
  if (!env.QBO_CLIENT_ID || !env.QBO_CLIENT_SECRET || !env.HEARTBEAT_TOKEN_KEY || !base)
    return { ok: false, status: 500, reason: "not_configured" };
  const basic = Buffer.from(`${env.QBO_CLIENT_ID}:${env.QBO_CLIENT_SECRET}`).toString("base64");
  try {
    const res = await (i.fetchImpl ?? fetch)(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri(base),
      }).toString(),
    });
    if (!res.ok) return { ok: false, status: 502, reason: "exchange_failed" };
    const j = (await res.json()) as { refresh_token?: string };
    if (!j.refresh_token) return { ok: false, status: 502, reason: "no_token" };
    await i.store.save(encryptToken(j.refresh_token, env.HEARTBEAT_TOKEN_KEY));
    return { ok: true };
  } catch {
    return { ok: false, status: 502, reason: "exchange_failed" };
  }
}

export const QBO_MESSAGES: Record<string, string> = {
  connected: "QuickBooks is connected. Figures will appear after the next sync.",
  forbidden: "Only the owner can connect QuickBooks.",
  bad_state: "The connect link expired or did not match. Please try again.",
  denied: "QuickBooks access was not approved.",
  no_code: "QuickBooks did not send a code. Please try again.",
  wrong_company: "That is a different QuickBooks company than the one set up. Nothing was saved.",
  not_configured: "QuickBooks settings are missing on the server.",
  exchange_failed: "QuickBooks did not accept the sign-in. Please try again.",
  no_token: "QuickBooks did not return a token. Please try again.",
};

/** Message for a ?reason= code; own keys only, so "constructor" etc. give nothing. */
export function qboMessage(reason: string | null | undefined): string | undefined {
  return reason && Object.hasOwn(QBO_MESSAGES, reason) ? QBO_MESSAGES[reason] : undefined;
}
