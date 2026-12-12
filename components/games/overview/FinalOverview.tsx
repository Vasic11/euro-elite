import type { GameDetail } from "@/lib/data/types";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";
import type { StandingRow } from "@/lib/stats/standings";

import { BestOnTeam } from "./BestOnTeam";
import { GameLeaders } from "./GameLeaders";
import { HeadToHeadSummary } from "./HeadToHead";
import { MatchInfo } from "./MatchInfo";
import { StandingsCard } from "./StandingsCard";
import { TeamComparison } from "./TeamComparison";

/**
 * Overview of a played game. Desktop (xl): best players of each team, the
 * short team comparison and the compact standings in three columns (lg: two,
 * the table on the right); under them, across the page, the game leaders in
 * every stat, the head-to-head row and the match information. Phone: one
 * column, the table last. Points by quarter are in the header.
 */
export function FinalOverview({
  game,
  headshots,
  h2h,
  standings,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
  h2h: HeadToHeadData;
  standings: StandingRow[];
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <BestOnTeam game={game} headshots={headshots} />
      </div>
      <div className="min-w-0 xl:col-start-2 xl:row-start-1">
        <TeamComparison game={game} />
      </div>
      <div className="min-w-0 max-lg:order-last lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-3 xl:row-span-1">
        <StandingsCard
          rows={standings}
          highlight={[game.home.team.code, game.away.team.code]}
        />
      </div>
      <div className="min-w-0 space-y-6 lg:col-span-full">
        <GameLeaders game={game} headshots={headshots} />
        <HeadToHeadSummary game={game} h2h={h2h} />
        <MatchInfo game={game} />
      </div>
    </div>
  );
}
