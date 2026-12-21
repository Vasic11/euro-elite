"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { finalGameCodes, finalRefreshDelay } from "@/lib/stats/liveView";

import { isRegistered, useLiveScores } from "./useLiveScore";

/**
 * Once the live data says a game this page shows is final, asks the server
 * for the page again (`router.refresh()`) a few times, spaced out
 * (`finalRefreshDelay`), so the page moves to the result the sync stores
 * (box score, PIR, standings) without a manual reload. Stops as soon as the
 * page no longer shows the game as unplayed: after a refresh that brought it
 * as played, its live components unregister it. Renders nothing; mounted
 * once in the root layout, it costs nothing on a page without live games.
 */
export function LiveFinalRefresh() {
  const router = useRouter();
  const scores = useLiveScores();
  const key = finalGameCodes(scores.values(), isRegistered).join(",");

  useEffect(() => {
    if (!key) return;
    const codes = key.split(",").map(Number);
    const since = Date.now();
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      const delay = finalRefreshDelay(since, attempts, Date.now());
      if (delay == null) return;
      timer = setTimeout(() => {
        // Already played on this page (an earlier refresh worked): done.
        if (!codes.some(isRegistered)) return;
        attempts++;
        router.refresh();
        next();
      }, delay);
    };
    next();
    return () => clearTimeout(timer);
  }, [key, router]);

  return null;
}
