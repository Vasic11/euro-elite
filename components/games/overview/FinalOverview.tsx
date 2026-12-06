import type { GameDetail } from "@/lib/data/types";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";

import { Periods } from "../Periods";
import { GameLeaders } from "./GameLeaders";
import { HeadToHeadSummary } from "./HeadToHead";
import { MatchInfo } from "./MatchInfo";
import { Card } from "./parts";

/**
 * Overview of a played game: points by period, then each side's leader in
 * every box score stat, with photos and links to the players, a one-row
 * head-to-head summary (opens its tab), then the match information (arena,
 * attendance, referees).
 */
export function FinalOverview({
  game,
  headshots,
  h2h,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
  h2h: HeadToHeadData;
}) {
  return (
    <>
      <Card title="Score by quarter">
        <Periods game={game} />
      </Card>
      <GameLeaders game={game} headshots={headshots} />
      <HeadToHeadSummary game={game} h2h={h2h} />
      <MatchInfo game={game} />
    </>
  );
}
