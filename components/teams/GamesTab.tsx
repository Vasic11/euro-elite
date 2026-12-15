"use client";

import { useState } from "react";

import { Segmented } from "@/components/ui/Segmented";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { groupGamesByMonth } from "@/lib/stats/teamView";

import { TeamGameRow } from "./TeamGameRow";

type Show = "results" | "upcoming";

/**
 * The Games tab (the old Results and Schedule pages together): played games
 * newest first, or the games still to play soonest first, by month. Both
 * lists are on the page already; the switch only picks one.
 */
export function GamesTab({
  teamCode,
  results,
  upcoming,
  ranks,
}: {
  teamCode: string;
  /** Newest first. */
  results: ScheduledGame[];
  /** Soonest first. */
  upcoming: ScheduledGame[];
  ranks: [string, number][];
}) {
  // Before the first game there are no results: open the schedule then.
  const [show, setShow] = useState<Show>(results.length === 0 ? "upcoming" : "results");
  const rankMap = new Map(ranks);
  const games = show === "results" ? results : upcoming;

  return (
    <section
      aria-labelledby="games-heading"
      className="space-y-5 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-6 lg:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="games-heading"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Games
        </h2>
        <Segmented
          label="Games"
          value={show}
          options={[
            { value: "results", label: `Results ${results.length}` },
            { value: "upcoming", label: `Upcoming ${upcoming.length}` },
          ]}
          onChange={setShow}
        />
      </div>

      {games.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {show === "results" ? "No games played yet." : "No games left on the schedule."}
        </p>
      ) : (
        <div className="space-y-5">
          {groupGamesByMonth(games).map((month) => (
            <div key={month.key}>
              <h3 className="border-b border-line pb-1.5 font-display text-sm font-bold tracking-wide text-ink-muted uppercase">
                {month.label}
              </h3>
              <ul className="divide-y divide-line">
                {month.games.map((g) => (
                  <TeamGameRow
                    key={g.gameCode}
                    game={g}
                    teamCode={teamCode}
                    ranks={rankMap}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
