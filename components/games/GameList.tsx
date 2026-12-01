import type { ScheduledGame } from "@/lib/stats/aggregate";

import { GameRow } from "./GameRow";

export function GameList({
  games,
  highlight,
  empty,
  ranks,
  from,
}: {
  games: ScheduledGame[];
  highlight?: string;
  empty: string;
  ranks?: Map<string, number>;
  /** Passed to every row, so the game page's back button returns here. */
  from?: string;
}) {
  if (games.length === 0) return <p className="text-ink-muted">{empty}</p>;
  return (
    <ul className="space-y-2">
      {games.map((g) => (
        <GameRow
          key={g.gameCode}
          game={g}
          highlight={highlight}
          ranks={ranks}
          from={from}
        />
      ))}
    </ul>
  );
}
