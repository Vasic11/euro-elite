"use client";

import type { TeamSummary } from "@/lib/euroleague/types";
import { livePartials } from "@/lib/stats/liveView";

import { Periods } from "./Periods";
import { useLiveScore } from "./useLiveScore";

/**
 * Points by quarter under the live score in the game header, from
 * `/api/live` (the quarters played so far; one "OT" column for everything
 * after Q4). Nothing until live data arrives, so a scheduled game and the
 * static HTML show no table.
 */
export function LivePeriods({
  gameCode,
  date,
  home,
  away,
}: {
  gameCode: number;
  date: string;
  home: TeamSummary;
  away: TeamSummary;
}) {
  const data = useLiveScore({ gameCode, date, played: false });
  const partials = data ? livePartials(data) : null;
  if (!data?.score || !partials) return null;
  return (
    <Periods
      home={{ team: home, partials: partials.home, score: data.score[0] }}
      away={{ team: away, partials: partials.away, score: data.score[1] }}
    />
  );
}
