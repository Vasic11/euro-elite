"use client";

import type { ReactNode } from "react";

import { formatTime } from "@/lib/euroleague/format";

import { LiveDot } from "./LiveDot";
import { useLive } from "./useLive";

/**
 * The middle of the game header for a game not yet played: the scheduled
 * view (`children`: time, day, "in N days") until the browser's clock says
 * the game is live (`useLive`, same rule as the home page and game rows).
 * Then a red "LIVE" (or the score, once a sync stored one) and "In progress ·
 * tip-off 18:00", in the same three lines, so nothing below moves.
 */
export function LiveCenter({
  date,
  homeScore,
  awayScore,
  children,
}: {
  date: string;
  homeScore: number;
  awayScore: number;
  children: ReactNode;
}) {
  const live = useLive({ played: false, date, homeScore, awayScore });
  if (!live) return children;
  const time = formatTime(date);
  return (
    <div className="text-center whitespace-nowrap">
      {live.score ? (
        <p className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-6xl">
          {live.score[0]}
          <span className="px-1.5 text-ink-faint sm:px-3">–</span>
          {live.score[1]}
        </p>
      ) : (
        <p className="font-display text-4xl leading-none sm:text-6xl">
          <LiveDot className="gap-2 [&>span]:size-2.5 sm:[&>span]:size-3.5" />
        </p>
      )}
      {/* Three lines, like the scheduled view. On a phone the middle column is
          narrow, so "In progress" and the tip-off take one line each. */}
      <p className="mt-2 text-sm font-semibold text-ink-muted sm:text-base">
        {live.score ? <LiveDot /> : "In progress"}
        {!live.score && <span className="hidden sm:inline"> · tip-off {time}</span>}
      </p>
      <p className="min-h-5 text-sm text-ink-muted">
        <span className="sm:hidden">Tip-off {time}</span>
        {live.score && (
          <span className="hidden sm:inline">In progress · tip-off {time}</span>
        )}
      </p>
    </div>
  );
}
