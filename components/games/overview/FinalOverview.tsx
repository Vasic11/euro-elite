import type { GameDetail } from "@/lib/data/types";

import { Periods } from "../Periods";
import { GameLeaders } from "./GameLeaders";
import { MatchInfo } from "./MatchInfo";
import { Card } from "./parts";

/**
 * Overview of a played game: points by period, then each side's leader in
 * every box score stat, with photos and links to the players, then the
 * match information (arena, attendance, referees).
 */
export function FinalOverview({
  game,
  headshots,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
}) {
  return (
    <>
      <Card title="Score by quarter">
        <Periods game={game} />
      </Card>
      <GameLeaders game={game} headshots={headshots} />
      <MatchInfo game={game} />
    </>
  );
}
