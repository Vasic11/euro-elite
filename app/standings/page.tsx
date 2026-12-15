import type { Metadata } from "next";

import { MatchList } from "@/components/games/MatchList";
import { StandingsBoard } from "@/components/standings/StandingsBoard";
import { StatsShell } from "@/components/stats/StatsShell";
import { getNextRound, getStandings, getVenueStandings } from "@/lib/data/standings";
import { rankMap } from "@/lib/stats/standings";

export const metadata: Metadata = {
  title: "Standings",
  description: "EuroLeague regular season standings and the next round of games.",
};

export default async function StandingsPage() {
  const [standings, home, away, next] = await Promise.all([
    getStandings(),
    getVenueStandings("home"),
    getVenueStandings("away"),
    getNextRound(),
  ]);

  return (
    <StatsShell
      active="/standings"
      title="Standings"
      description="Ordered by wins. Ties go to head-to-head once the tied clubs have played all their games against each other, otherwise to point difference. Overtime points don't count, as in the official table."
    >
      <div className="space-y-12">
        <StandingsBoard all={standings} home={home} away={away} />

        {next.length > 0 && (
          <section className="max-w-2xl space-y-4">
            <h2 className="font-display text-3xl font-extrabold uppercase">
              Round {next[0].round}
            </h2>
            <MatchList games={next} groupByDay ranks={rankMap(standings)} />
          </section>
        )}
      </div>
    </StatsShell>
  );
}
