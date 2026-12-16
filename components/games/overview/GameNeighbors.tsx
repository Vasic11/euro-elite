import Link from "next/link";

import { VenueIcon } from "@/components/players/log/VenueIcon";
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
 *
 * Widths follow the card, not the window (container queries): two rows side
 * by side only when each still gets 24rem (`@min-[49rem]`), and inside a row
 * narrower than 24rem the date (or result) moves under the names, so names
 * are not cut; `truncate` is only the last guard at 320 px.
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
      <div className="@container">
        <ul className="grid gap-3 @min-[49rem]:grid-cols-2">
          {games.map((g) => (
            <li key={g.team.code} className="@container min-w-0">
              <NeighborRow game={g} />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function NeighborRow({ game }: { game: NeighborGame }) {
  const { team, opponent, score } = game;
  return (
    <Link
      href={`/games/${game.gameCode}`}
      className="grid min-h-16 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-md bg-canvas px-3 py-2.5 outline-none hover:bg-line focus-visible:ring-2 focus-visible:ring-accent @min-[24rem]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[24rem]:px-4"
    >
      <ClubCrest team={team} className="size-9" width={72} />
      <span className="min-w-0">
        <span className="block truncate font-display text-lg leading-tight font-bold uppercase">
          {team.shortName}
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-ink-muted">
          <VenueIcon home={game.isHome} />
          <ClubCrest team={opponent} className="size-5" width={40} />
          <span className="truncate">{opponent.shortName}</span>
        </span>
      </span>
      {/* Under the names (second column) in a narrow row, on the right in a wide one */}
      <span className="col-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 @min-[24rem]:col-start-3 @min-[24rem]:row-start-1 @min-[24rem]:flex-col @min-[24rem]:items-end @min-[24rem]:text-right">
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
