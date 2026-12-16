"use client";

import type { ReactNode } from "react";

import { useClock } from "@/components/ui/useClock";
import { isLiveAt } from "@/lib/stats/live";

/**
 * The time cell of an unplayed game row: the tip-off time (`children`) until
 * the browser's clock says the game is live (`isLiveAt`: started, not played,
 * under 3 h), then a red dot and "LIVE". The server and hydration render the
 * time (no clock yet), so static pages never freeze a "LIVE" into their HTML.
 */
export function LiveTime({ date, children }: { date: string; children: ReactNode }) {
  const now = useClock();
  if (now == null || !isLiveAt({ played: false, date }, now)) return children;
  return (
    <span className="inline-flex items-center justify-center gap-1 font-display font-bold tracking-wide text-loss">
      <span
        aria-hidden
        className="size-1.5 shrink-0 rounded-full bg-loss motion-safe:animate-pulse"
      />
      LIVE
    </span>
  );
}
