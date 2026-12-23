"use client";

import type { ComponentProps } from "react";

import { liveLabel } from "@/lib/stats/liveView";

import { MatchRowSide } from "./MatchRowSide";
import { useLiveView } from "./useLiveView";

/**
 * One side of a game row for a game not yet played: the live score once the
 * live route has it, else `fallback` (the score the last sync stored). While a
 * live game has neither, a skeleton until the first answer, then "–". Once the
 * live data says the game is over, the winner is bold and the loser muted, as
 * in the row of a played game. The server and hydration render the fallback.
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
} & Omit<ComponentProps<typeof MatchRowSide>, "score" | "result" | "missing">) {
  const view = useLiveView({ gameCode, date });
  if (view.kind !== "score") {
    return (
      <MatchRowSide
        {...rest}
        score={fallback}
        result={null}
        missing={view.kind === "scheduled" ? undefined : view.kind}
      />
    );
  }
  const mine = view.data.score[side];
  const theirs = view.data.score[1 - side];
  const over = !liveLabel(view.data).running;
  return (
    <MatchRowSide
      {...rest}
      score={mine}
      result={over && mine !== theirs ? (mine > theirs ? "won" : "lost") : null}
    />
  );
}
