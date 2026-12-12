import type { GameDetail } from "@/lib/data/types";
import type { TeamSummary } from "@/lib/euroleague/types";
import { teamBox } from "@/lib/stats/game";
import { overviewComparison } from "@/lib/stats/gameView";

import { ClubCrest } from "../ClubCrest";
import { GameTabLink } from "../GameTabs";
import { ComparisonBar } from "../TeamStatistics";
import { Card } from "./parts";

/**
 * Short team comparison on the Overview tab (field goals, rebounds, assists,
 * turnovers) with a link to the full Statistics tab. Narrow enough for one of
 * three columns on desktop: crests and codes instead of the full header.
 */
export function TeamComparison({ game }: { game: GameDetail }) {
  const home = teamBox(game.players, true).total;
  const away = teamBox(game.players, false).total;
  if (!home || !away) return null;

  return (
    <Card
      title="Team stats"
      aside={
        <GameTabLink
          tab="stats"
          className="rounded text-sm font-semibold text-accent-ink underline-offset-4 hover:underline"
        >
          All statistics <span aria-hidden>→</span>
        </GameTabLink>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <Club team={game.home.team} />
          <Club team={game.away.team} right />
        </div>
        <ul className="space-y-4">
          {overviewComparison(home, away).map((row) => (
            <ComparisonBar key={row.label} row={row} />
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Club({ team, right = false }: { team: TeamSummary; right?: boolean }) {
  return (
    <span
      className={`flex items-center gap-2 font-display text-lg font-bold uppercase ${
        right ? "flex-row-reverse" : ""
      }`}
    >
      <ClubCrest team={team} labelled className="size-7" width={56} />
      {team.shortName}
    </span>
  );
}
