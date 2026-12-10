"use client";

import { useEffect, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useRefresh } from "./RefreshContext";
import ValueReturnedLink from "./ValueReturnedLink";
import HeartbeatLink from "./HeartbeatLink";
import { useMe } from "@/hooks/useMe";
import { ANALYTICS_SITES, X_ACCOUNTS, LINKEDIN_ACCOUNTS, SEARCH_CONSOLE_SITES } from "@/lib/constants";
import { FiRefreshCw } from "react-icons/fi";
import BrandMark from "./BrandMark";
import WorkspaceSwitch from "./WorkspaceSwitch";
import { workspaceFromPath } from "@/lib/workspace";

// Navy for VCoS, teal for the Command Centre (Darryl's design tokens).
const HEADER_BG = {
  vcos: "radial-gradient(1200px 400px at 85% -20%, #2A4380 0, transparent 60%), linear-gradient(135deg, #0F1B33, #1C2E55)",
  cc: "radial-gradient(1200px 400px at 85% -20%, #145E6C 0, transparent 60%), linear-gradient(135deg, #0B3F4A, #0E5B6A)",
} as const;

export default function Topbar() {
  const { me, isAdmin, canSeeHeartbeat } = useMe();
  const [dateStr, setDateStr] = useState("");
  const { triggerRefresh } = useRefresh();
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const workspace = workspaceFromPath(usePathname());

  useEffect(() => {
    setDateStr(
      new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    );
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      fetch("/api/clickup-tasks", { method: "POST" }),
      fetch("/api/slack-stats", { method: "POST" }),
      fetch("/api/webwork", { method: "POST" }),
      fetch("/api/fireflies-meetings", { method: "POST" }),
      fetch("/api/value-returned-clickup", { method: "POST" }),
      ...ANALYTICS_SITES.map((s) =>
        fetch(`/api/analytics?site=${s.id}`, { method: "POST" }),
      ),
      ...X_ACCOUNTS.map((a) =>
        fetch(`/api/x-analytics?account=${a.id}`, { method: "POST" }),
      ),
      ...LINKEDIN_ACCOUNTS.map((a) =>
        fetch(`/api/linkedin-analytics?account=${a.id}`, { method: "POST" }),
      ),
      ...SEARCH_CONSOLE_SITES.map((s) =>
        fetch(`/api/search-console?site=${s.id}`, { method: "POST" }),
      ),
    ]);
    triggerRefresh();
    setRefreshing(false);
  }, [triggerRefresh]);

  // ── Self-heal ────────────────────────────────────────────────────────────
  // The daily Netlify scheduled refresh (netlify/functions/cron-refresh.ts) can
  // silently stop firing (it has before - cache went 18 days stale with no
  // alert). Rather than depend solely on that external cron, whoever opens the
  // app checks whether the cache is badly stale (not the routine few-minutes
  // staleness the SWR cache expects, but a sign the daily job actually missed
  // a day) and triggers the same live refresh the button above does. Gated by
  // a per-browser cooldown so a still-broken upstream API isn't hammered.
  useEffect(() => {
    const STALE_MINUTES_THRESHOLD = 12 * 60; // routine cache age is fine; only self-heal once the daily job has clearly missed
    const COOLDOWN_MS = 6 * 60 * 60 * 1000;
    const STORAGE_KEY = "vcos-auto-heal-at";
    const SOURCES = [
      "clickup-tasks",
      "slack-stats",
      "webwork",
      "fireflies-meetings",
    ];

    let lastAttempt = 0;
    try {
      lastAttempt = Number(localStorage.getItem(STORAGE_KEY) ?? 0);
    } catch {
      /* private mode */
    }
    if (Date.now() - lastAttempt < COOLDOWN_MS) return;

    Promise.all(
      SOURCES.map((s) =>
        fetch(`/api/${s}`, { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => null),
      ),
    ).then((results) => {
      const needsHeal = results.some(
        (r) =>
          r &&
          typeof r._ageMinutes === "number" &&
          r._ageMinutes > STALE_MINUTES_THRESHOLD,
      );
      if (!needsHeal) return;
      try {
        localStorage.setItem(STORAGE_KEY, String(Date.now()));
      } catch {
        /* private mode */
      }
      Promise.allSettled(
        SOURCES.map((s) => fetch(`/api/${s}`, { method: "POST" })),
      ).then(() => triggerRefresh());
    });
  }, [triggerRefresh]);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }, [router]);

  return (
    <div
      className="text-white h-16 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40 transition-[background] duration-[360ms] motion-reduce:transition-none"
      style={{ background: HEADER_BG[workspace] }}
    >
      {/* Gold accent line */}
      <span
        aria-hidden
        className="absolute left-0 right-0 bottom-0 h-[3px]"
        style={{
          background: "linear-gradient(90deg, #C9A24B, #E9D18F 40%, #C9A24B)",
        }}
      />
      {/* Brand */}
      <div className="flex items-center gap-3 min-w-0 overflow-hidden">
        <BrandMark />
        <WorkspaceSwitch />
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
        {/* Date - hidden on mobile */}
        <span className="hidden md:block text-sm text-on-navy-dim">{dateStr}</span>

        {/* Live indicator */}
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-light opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-gold" />
          </span>
          <span className="hidden sm:block text-sm font-semibold text-gold-light">
            Live
          </span>
        </div>

        <ValueReturnedLink isAdmin={isAdmin} />
        <HeartbeatLink canSeeHeartbeat={canSeeHeartbeat} />

        {/* Refresh */}
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors disabled:opacity-40"
          title="Refresh all data"
        >
          <FiRefreshCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
          />
          <span className="hidden sm:inline">
            {refreshing ? "Refreshing" : "Refresh"}
          </span>
        </button>

        {/* User + Sign out */}
        {me && (
          <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-white/20">
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <span className="text-sm font-semibold text-white">
                {me.username}
              </span>
              <span className="text-xs text-on-navy-dim capitalize">
                {me.role}
              </span>
            </div>
            <a
              href="/account/password"
              className="px-2 sm:px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
            >
              Password
            </a>
            <button
              onClick={handleLogout}
              className="px-2 sm:px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
