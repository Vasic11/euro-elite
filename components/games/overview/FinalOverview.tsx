import type { GameDetail } from "@/lib/data/types";
import { type GameLeader, gameLeaders, LEADER_KEYS } from "@/lib/stats/gameCenter";

import { Periods } from "../Periods";
import { LeaderRows, type LeaderCell } from "./LeaderRows";
import { Card, SidesHeader } from "./parts";

/**
 * Overview odigrane utakmice: poeni po četvrtinama i najbolji igrač svakog
 * tima u poenima, skokovima, asistencijama i PIR-u, sa linkom na profil.
 */
export function FinalOverview({
  game,
  profiles,
}: {
  game: GameDetail;
  /** Codes of players who have a profile page. */
  profiles: Set<string>;
}) {
  const from = `?from=${encodeURIComponent(`/games/${game.gameCode}`)}`;
  const home = gameLeaders(game.players, true);
  const away = gameLeaders(game.players, false);
  const cell = (leader: GameLeader | undefined): LeaderCell | null =>
    leader
      ? {
          name: leader.player.name,
          href: profiles.has(leader.player.personCode)
            ? `/players/${leader.player.personCode}${from}`
            : null,
          value: leader.value,
          valueText: String(leader.value),
        }
      : null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
      <Card title="Score by quarter">
        <Periods game={game} />
      </Card>

      {(home.length > 0 || away.length > 0) && (
        <Card title="Game leaders">
          <SidesHeader home={game.home.team} away={game.away.team} />
          <LeaderRows
            rows={LEADER_KEYS.map(({ key, label }) => ({
              label,
              home: cell(home.find((l) => l.key === key)),
              away: cell(away.find((l) => l.key === key)),
            }))}
          />
        </Card>
      )}
    </div>
  );
}
