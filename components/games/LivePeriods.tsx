"use client";

import type { TeamSummary } from "@/lib/euroleague/types";
import { livePartials } from "@/lib/stats/liveView";

import { Periods } from "./Periods";
import { useLive } from "./useLive";
import { useLiveOff, useLiveScore } from "./useLiveScore";

/**
 * Points by quarter under the live score in the game header, from
 * `/api/live` (the quarters played so far; one "OT" column for everything
 * after Q4). A scheduled game and the static HTML show no table. Once the
 * game is live by the browser's clock (`useLive`) an invisible table of the
 * same height holds the place, so the first answer moves nothing below.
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
  const live = useLive({ played: false, date });
  const off = useLiveOff();
  const data = useLiveScore({ gameCode, date, played: false });
  const partials = data ? livePartials(data) : null;
  if (!data?.score || !partials) {
    if (!live || off) return null;
    return (
      <div aria-hidden className="invisible">
        <Periods
          home={{ team: home, partials: [0], score: 0 }}
          away={{ team: away, partials: [0], score: 0 }}
        />
      </div>
    );
  }
  return (
    <Periods
      home={{ team: home, partials: partials.home, score: data.score[0] }}
      away={{ team: away, partials: partials.away, score: data.score[1] }}
    />
  );
}
