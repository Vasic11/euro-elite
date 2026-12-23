"use client";

import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/Skeleton";
import { liveLabel } from "@/lib/stats/liveView";

import { LiveDot } from "./LiveDot";
import { useLiveView } from "./useLiveView";

/**
 * The time cell of an unplayed game row: the tip-off time (`children`) until
 * the game is live. With live data the period in red and the clock under it
 * ("2nd" / "06:42", "HT", "End 1st"), "FT" once it ended. Live by the
 * browser's clock only: a skeleton until the first answer, the tip-off time
 * when there is no live score, or a red "LIVE" beside a score the last sync
 * stored. The server and hydration render the time.
 */
export function LiveTime({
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
    if (!label.running) return <span className="text-ink">{label.short}</span>;
    const [first, ...rest] = label.short.split(" ");
    return (
      <>
        <span className="block font-display font-bold tracking-wide text-loss">
          {first}
        </span>
        {rest.length > 0 && (
          <span className="block font-normal text-ink-muted">{rest.join(" ")}</span>
        )}
      </>
    );
  }
  if (view.kind === "scheduled") return children;
  if (view.synced) return <LiveDot />;
  return view.kind === "loading" ? <Skeleton className="h-3 w-8" /> : children;
}
