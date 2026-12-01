import type { GameDetail } from "@/lib/data/types";
import { type GameLeader, gameLeaderRows, MIN_ATTEMPTS } from "@/lib/stats/gameCenter";

import { type LeaderEntry, LeaderTable } from "../LeaderTable";
import { Card } from "./parts";

/**
 * Game leaders of a played game: each side's best player in every box score
 * stat (`gameLeaderRows`). Photos come from the season's players (already
 * cached), keyed by code.
 */
export function GameLeaders({
  game,
  headshots,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
}) {
  const rows = gameLeaderRows(game.players);
  if (rows.every((r) => !r.home && !r.away)) return null;
  const from = `?from=${encodeURIComponent(`/games/${game.gameCode}`)}`;

  const entry = (leader: GameLeader | null, teamCode: string): LeaderEntry | null => {
    if (!leader) return null;
    const { personCode, name } = leader.player;
    return {
      personCode,
      name,
      href: headshots.has(personCode) ? `/players/${personCode}${from}` : null,
      imageUrl: headshots.get(personCode) ?? null,
      teamCode,
      text: leader.text,
      detail: leader.detail,
    };
  };

  return (
    <Card title="Game leaders">
      <LeaderTable
        home={game.home.team}
        away={game.away.team}
        rows={rows.map((row) => ({
          key: row.key,
          label: row.label,
          home: entry(row.home, game.home.team.code),
          away: entry(row.away, game.away.team.code),
          better: row.better,
        }))}
      />
      <p className="text-xs text-ink-muted">
        Shooting leaders need at least {MIN_ATTEMPTS.two} two-point, {MIN_ATTEMPTS.three}{" "}
        three-point or {MIN_ATTEMPTS.ft} free throw attempts.
      </p>
    </Card>
  );
}
