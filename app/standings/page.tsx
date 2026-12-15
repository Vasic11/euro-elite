import type { Metadata } from "next";

import { GameRow } from "@/components/games/GameRow";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { StatsShell } from "@/components/stats/StatsShell";
import { getNextRound, getStandings } from "@/lib/data/standings";
import { rankMap } from "@/lib/stats/standings";

export const metadata: Metadata = {
  title: "Standings",
  description: "EuroLeague regular season standings and the next round of games.",
};

export default async function StandingsPage() {
  const [standings, next] = await Promise.all([getStandings(), getNextRound()]);
  const ranks = rankMap(standings);

  return (
    <StatsShell
      active="/standings"
      title="Standings"
      description="Ordered by wins. Ties go to head-to-head once the tied clubs have played all their games against each other, otherwise to point difference. Overtime points don't count, as in the official table."
    >
      <div className="space-y-12">
        <StandingsTable rows={standings} />

        {next.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-3xl font-extrabold uppercase">
              Round {next[0].round}
            </h2>
            <ul className="space-y-2">
              {next.map((g) => (
                <GameRow key={g.gameCode} game={g} ranks={ranks} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </StatsShell>
  );
}
