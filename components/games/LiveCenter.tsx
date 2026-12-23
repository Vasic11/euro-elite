"use client";

import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/Skeleton";
import { formatTime } from "@/lib/euroleague/format";
import { liveLabel } from "@/lib/stats/liveView";

import { LiveDot } from "./LiveDot";
import { useLiveView } from "./useLiveView";

/**
 * The middle of the game header for a game not yet played: the scheduled
 * view (`children`: time, day, "in N days") until the game is live. With live
 * data the score, the period and clock ("2nd · 06:42", "Halftime", "Final")
 * and a red "LIVE". Until the first answer a skeleton of the same three lines;
 * with no live score the scheduled view stays and `LivePeriods` says so. A
 * score the last sync stored is shown in both cases. Always three lines, so
 * nothing below moves.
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
  const view = useLiveView({ gameCode, date, homeScore, awayScore });

  if (view.kind === "score") {
    const label = liveLabel(view.data);
    const [home, away] = view.data.score;
    const done = !label.running;
    return (
      <div className="text-center whitespace-nowrap">
        <p className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-6xl">
          <span className={done && home < away ? "text-ink-muted" : ""}>{home}</span>
          <span className="px-1.5 text-ink-faint sm:px-3">–</span>
          <span className={done && away < home ? "text-ink-muted" : ""}>{away}</span>
        </p>
        {/* Uppercase only for "Final": "4TH" reads worse than "4th" */}
        <p
          className={`mt-2 font-display text-sm font-bold tracking-wide tabular-nums sm:text-base ${
            done ? "text-accent-ink uppercase" : "text-loss"
          }`}
        >
          {label.long}
        </p>
        <p className="min-h-5 text-sm text-ink-muted">
          {done ? `Tip-off ${formatTime(date)}` : <LiveDot />}
        </p>
      </div>
    );
  }

  if (view.kind === "scheduled") return children;

  if (view.synced) {
    return (
      <div className="text-center whitespace-nowrap">
        <p className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-6xl">
          {view.synced[0]}
          <span className="px-1.5 text-ink-faint sm:px-3">–</span>
          {view.synced[1]}
        </p>
        <p className="mt-2 text-sm font-semibold sm:text-base">
          <LiveDot />
        </p>
        <p className="min-h-5 text-sm text-ink-muted">Tip-off {formatTime(date)}</p>
      </div>
    );
  }

  if (view.kind === "unavailable") return children;

  return (
    <div className="text-center whitespace-nowrap">
      <p className="text-4xl leading-none sm:text-6xl">
        <Skeleton className="h-[0.8em] w-[2.6em] align-middle" />
      </p>
      <p className="mt-2 text-sm sm:text-base">
        <Skeleton className="h-[0.8em] w-20 align-middle" />
      </p>
      <p className="min-h-5 text-sm">
        <Skeleton className="h-[0.8em] w-10 align-middle" />
      </p>
    </div>
  );
}
