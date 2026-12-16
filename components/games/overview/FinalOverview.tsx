import type { GameDetail } from "@/lib/data/types";
import type { NeighborGame } from "@/lib/stats/gameNeighbors";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";
import type { StandingRow } from "@/lib/stats/standings";

import { BestOnTeam } from "./BestOnTeam";
import { GameLeaders } from "./GameLeaders";
import { GameNeighbors } from "./GameNeighbors";
import { HeadToHeadSummary } from "./HeadToHead";
import { MatchInfo } from "./MatchInfo";
import { StandingsCard } from "./StandingsCard";
import { TeamComparison } from "./TeamComparison";

/**
 * Overview of a played game.
 *
 * Desktop (xl), so the columns end at about the same height: on the left two
 * thirds, best players of each team next to the short team comparison, and
 * under both the game leaders in every stat (12 rows: ~1300 px in one narrow
 * column, so they get two); on the right, the compact standings, the
 * head-to-head row and the match information. Below xl one column in
 * reading order: the wrappers are `contents` there, so their cards line up in
 * one list by `order`. Points by quarter are in the header. Each club's next
 * game ends the tab, full width.
 */
export function FinalOverview({
  game,
  headshots,
  h2h,
  standings,
  next,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
  h2h: HeadToHeadData;
  standings: StandingRow[];
  /** Each club's next unplayed game (`nextGames`). */
  next: NeighborGame[];
}) {
  const stack = "min-w-0 max-xl:contents xl:flex xl:flex-col xl:gap-6";
  return (
    <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_24rem] xl:items-start">
      <div className="min-w-0 max-xl:order-1">
        <BestOnTeam game={game} headshots={headshots} />
      </div>
      <div className="min-w-0 max-xl:order-2">
        <TeamComparison game={game} />
      </div>
      <div className={`${stack} xl:col-start-3 xl:row-span-2 xl:row-start-1`}>
        <div className="min-w-0 max-xl:order-6">
          <StandingsCard
            rows={standings}
            highlight={[game.home.team.code, game.away.team.code]}
          />
        </div>
        <div className="min-w-0 max-xl:order-4">
          <HeadToHeadSummary game={game} h2h={h2h} />
        </div>
        <div className="min-w-0 max-xl:order-5">
          <MatchInfo game={game} stackFrom="xl" />
        </div>
      </div>
      <div className="min-w-0 max-xl:order-3 xl:col-span-2">
        <GameLeaders game={game} headshots={headshots} />
      </div>
      {next.length > 0 && (
        <div className="min-w-0 max-xl:order-7 xl:col-span-3">
          <GameNeighbors title="Next up" games={next} />
        </div>
      )}
    </div>
  );
}
