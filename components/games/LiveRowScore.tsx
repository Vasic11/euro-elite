"use client";

import { hasLiveScore } from "@/lib/stats/liveView";

import { useLiveScore } from "./useLiveScore";

/**
 * One side's score in a game row for a game not yet played: the live score
 * once `/api/live` has it, else `fallback` (the score the last sync stored, or
 * nothing). The server and hydration render the fallback.
 */
export function LiveRowScore({
  gameCode,
  date,
  side,
  fallback,
  className,
}: {
  gameCode: number;
  date: string;
  side: 0 | 1;
  fallback: number | null;
  className: string;
}) {
  const live = useLiveScore({ gameCode, date, played: false });
  const value = hasLiveScore(live) ? live.score[side] : fallback;
  if (value == null) return null;
  return <span className={className}>{value}</span>;
}
