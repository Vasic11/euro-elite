"use client";

import type { ReactNode } from "react";

import { hasLiveScore, liveLabel } from "@/lib/stats/liveView";

import { LiveDot } from "./LiveDot";
import { PeriodText } from "./PeriodText";
import { useLive } from "./useLive";
import { useLiveScore } from "./useLiveScore";

/**
 * The time cell of an unplayed game row: the tip-off time (`children`) until
 * the game is live. With live data (`useLiveScore`) the period in red and the
 * clock under it ("Q2" / "06:42", "HT", "End Q1"), "FT" once it ended; live by
 * the browser's clock only (`isLiveAt`) a red dot and "LIVE". The server and
 * hydration render the time, so static pages never freeze a live state.
 */
export function LiveTime({
  gameCode,
  date,
  children,
}: {
  gameCode: number;
  date: string;
  children: ReactNode;
}) {
  const live = useLive({ played: false, date });
  const score = useLiveScore({ gameCode, date, played: false });
  if (hasLiveScore(score)) {
    const label = liveLabel(score);
    if (!label.running) return <span className="text-ink">{label.short}</span>;
    const [first, ...rest] = label.short.split(" ");
    return (
      <>
        <span className="block font-display font-bold tracking-wide text-loss">
          <PeriodText text={first} />
        </span>
        {rest.length > 0 && (
          <span className="block font-normal text-ink-muted">{rest.join(" ")}</span>
        )}
      </>
    );
  }
  if (!live) return children;
  return <LiveDot />;
}
