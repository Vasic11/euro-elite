"use client";

import { useSyncExternalStore } from "react";

import { daysUntil, relativeDayLabel } from "@/lib/stats/gameView";

const subscribe = () => () => {};

/**
 * "in 3 days" under a scheduled game's date. Computed in the browser: the
 * page is static (ISR without expiry), so a number rendered on the server
 * would freeze on the day of the build. The parent keeps one line of room for
 * it, so nothing moves when it appears.
 */
export function RelativeDay({ iso }: { iso: string }) {
  const label = useSyncExternalStore(
    subscribe,
    () => relativeDayLabel(daysUntil(iso, new Date())),
    () => null,
  );
  return <>{label}</>;
}
