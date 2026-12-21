"use client";

import type { ComponentProps } from "react";

import { hasLiveScore, liveLabel } from "@/lib/stats/liveView";

import { MatchRowSide } from "./MatchRowSide";
import { useLiveScore } from "./useLiveScore";

/**
 * One side of a game row for a game not yet played: the live score once
 * `/api/live` has it, else `fallback` (the score the last sync stored, or
 * nothing). Once the live data says the game is over, the winner is bold and
 * the loser muted, as in the row of a played game. The server and hydration
 * render the fallback.
 */
export function LiveRowSide({
  gameCode,
  date,
  side,
  fallback,
  ...rest
}: {
  gameCode: number;
  date: string;
  side: 0 | 1;
  fallback: number | null;
} & Omit<ComponentProps<typeof MatchRowSide>, "score" | "result">) {
  const live = useLiveScore({ gameCode, date, played: false });
  if (!hasLiveScore(live)) {
    return <MatchRowSide {...rest} score={fallback} result={null} />;
  }
  const mine = live.score[side];
  const theirs = live.score[1 - side];
  const over = !liveLabel(live).running;
  return (
    <MatchRowSide
      {...rest}
      score={mine}
      result={over && mine !== theirs ? (mine > theirs ? "won" : "lost") : null}
    />
  );
}
