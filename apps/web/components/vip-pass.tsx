"use client";

import { useEffect } from "react";

/**
 * VIP pass detector. Renders nothing.
 *
 * If the URL has an "infinity" query param (any of these all work):
 *     /?infinity
 *     /?infinity=1
 *     /?=infinity
 * the visitor gets a 24-hour pass that bypasses the trial pool's per-user
 * cap. Surfaced as the `x-seo-vip: 1` header on chat requests (lib/api.ts).
 *
 * The daily $ cap on the orchestrator's trial AI key is still enforced —
 * this is intentional, since the pass is shareable and we don't want a
 * single URL leak to nuke our monthly Anthropic spend.
 */
const PASS_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export function VipPass() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    // Match `?infinity`, `?infinity=anything`, or the unusual `?=infinity`
    // (key empty, value "infinity").
    const hasParam =
      url.searchParams.has("infinity") ||
      url.searchParams.get("") === "infinity" ||
      url.search.replace(/^\?/, "") === "infinity";
    if (!hasParam) return;
    const until = Date.now() + PASS_TTL_MS;
    localStorage.setItem("seo_vip_until", String(until));
    // Drop the param from the URL so it's not pasted around inadvertently.
    url.searchParams.delete("infinity");
    url.searchParams.delete("");
    const clean = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, "", clean || "/");
  }, []);
  return null;
}
