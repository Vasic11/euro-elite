"use client";

import type { TeamSummary } from "@/lib/euroleague/types";
import { livePartials } from "@/lib/stats/liveView";

import { Periods } from "./Periods";
import { useLiveView } from "./useLiveView";

/**
 * Points by quarter under the live score in the game header, from the live
 * route (the quarters played so far; one "OT" column for everything after
 * Q4). A scheduled game and the static HTML show no table. Once the game is
 * live by the browser's clock an invisible table of the same height holds the
 * place, so the first answer moves nothing below; when there is no live score,
 * one calm line says so in that same space.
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
  const view = useLiveView({ gameCode, date });
  if (view.kind === "scheduled") return null;
  const partials = view.kind === "score" ? livePartials(view.data) : null;
  if (view.kind === "score" && partials) {
    const { score } = view.data;
    return (
      <Periods
        home={{ team: home, partials: partials.home, score: score[0] }}
        away={{ team: away, partials: partials.away, score: score[1] }}
      />
    );
  }
  return (
    <div className="relative">
      <div aria-hidden className="invisible">
        <Periods
          home={{ team: home, partials: [0], score: 0 }}
          away={{ team: away, partials: [0], score: 0 }}
        />
      </div>
      {view.kind === "unavailable" && (
        <p className="absolute inset-0 flex items-center justify-center text-center text-sm text-ink-muted">
          Live score unavailable right now
        </p>
      )}
    </div>
  );
}
