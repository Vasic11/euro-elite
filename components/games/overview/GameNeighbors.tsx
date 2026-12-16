import Link from "next/link";

import { formatGameDate } from "@/lib/euroleague/format";
import type { NeighborGame } from "@/lib/stats/gameNeighbors";
import { roundLabel } from "@/lib/stats/rounds";

import { ClubCrest } from "../ClubCrest";
import { Card } from "./parts";

/**
 * Bottom of the Overview tab: each club's next game (under a played game,
 * "Next up") or its last result (under a scheduled one, "Previous"). A club
 * with no such game has no row; with no rows the card is not drawn. Dates
 * are absolute (Belgrade time), so nothing relative is frozen into the page.
 */
export function GameNeighbors({
  title,
  games,
}: {
  title: "Next up" | "Previous";
  games: NeighborGame[];
}) {
  if (games.length === 0) return null;
  return (
    <Card title={title}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {games.map((g) => (
          <li key={g.team.code}>
            <NeighborRow game={g} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function NeighborRow({ game }: { game: NeighborGame }) {
  const { team, opponent, score } = game;
  const where = game.isHome ? "vs" : "@";
  return (
    <Link
      href={`/games/${game.gameCode}`}
      className="flex min-h-16 items-center gap-3 rounded-md bg-canvas px-3 py-2.5 outline-none hover:bg-line focus-visible:ring-2 focus-visible:ring-accent sm:px-4"
    >
      <ClubCrest team={team} className="size-9" width={72} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg leading-tight font-bold uppercase">
          {team.shortName}
        </span>
        <span className="block truncate text-sm text-ink-muted">
          {where} {opponent.shortName}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        {score ? (
          <span className="flex items-center gap-2">
            <span
              className={`flex size-6 items-center justify-center rounded-[4px] font-display text-sm leading-none font-bold text-white ${
                score.result === "W" ? "bg-form-win" : "bg-form-loss"
              }`}
            >
              <span aria-hidden>{score.result}</span>
              <span className="sr-only">{score.result === "W" ? "Won" : "Lost"}</span>
            </span>
            <span className="font-display text-xl leading-none font-bold tabular-nums">
              {score.team}–{score.opponent}
            </span>
          </span>
        ) : (
          <span className="text-sm font-semibold tabular-nums">
            {formatGameDate(game.date)}
          </span>
        )}
        <span className="text-xs text-ink-muted">
          {roundLabel(game.round, game.phase)}
        </span>
      </span>
    </Link>
  );
}
