"use client";

import type { ReactNode } from "react";

import { formatTime } from "@/lib/euroleague/format";
import { hasLiveScore, liveLabel } from "@/lib/stats/liveView";

import { LiveDot } from "./LiveDot";
import { PeriodText } from "./PeriodText";
import { useLive } from "./useLive";
import { useLiveScore } from "./useLiveScore";

/**
 * The middle of the game header for a game not yet played: the scheduled
 * view (`children`: time, day, "in N days") until the game is live. With live
 * data (`useLiveScore`) the score, the period and clock ("Q2 · 06:42",
 * "Halftime", "Final") and a red "LIVE"; live by the browser's clock only
 * (`useLive`), a red "LIVE" (or the score a sync stored) and "In progress ·
 * tip-off 18:00". Always three lines, so nothing below moves.
 */
export function LiveCenter({
  gameCode,
  date,
  homeScore,
  awayScore,
  children,
}: {
  gameCode: number;
  date: string;
  homeScore: number;
  awayScore: number;
  children: ReactNode;
}) {
  const live = useLive({ played: false, date, homeScore, awayScore });
  const data = useLiveScore({ gameCode, date, played: false });
  const time = formatTime(date);

  if (hasLiveScore(data)) {
    const label = liveLabel(data);
    const [home, away] = data.score;
    const done = !label.running;
    return (
      <div className="text-center whitespace-nowrap">
        <p className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-6xl">
          <span className={done && home < away ? "text-ink-muted" : ""}>{home}</span>
          <span className="px-1.5 text-ink-faint sm:px-3">–</span>
          <span className={done && away < home ? "text-ink-muted" : ""}>{away}</span>
        </p>
        <p
          className={`mt-2 font-display text-sm font-bold tracking-wide uppercase sm:text-base ${
            done ? "text-accent-ink" : "text-loss"
          }`}
        >
          <PeriodText text={label.long} />
        </p>
        <p className="min-h-5 text-sm text-ink-muted">
          {done ? `Tip-off ${time}` : <LiveDot />}
        </p>
      </div>
    );
  }

  if (!live) return children;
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
