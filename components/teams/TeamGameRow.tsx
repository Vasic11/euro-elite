import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { ClubName } from "@/components/players/log/GameLogTable";
import { VenueIcon } from "@/components/players/log/VenueIcon";
import { formatDayMonth, formatGameDate, formatTime } from "@/lib/euroleague/format";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { teamSide } from "@/lib/stats/teamView";

/**
 * One game of the club, from its side, like a row of the player's game log:
 * home/away icon, the opponent's crest and name (with its place in the
 * table), date and round under it, and on the right W/L with the score, or
 * the tip-off time (Belgrade) for a game still to play. The whole row is one
 * link to the game.
 */
export function TeamGameRow({
  game,
  teamCode,
  ranks,
}: {
  game: ScheduledGame;
  teamCode: string;
  /** Place in the table by club code: "(6)" after the opponent. */
  ranks?: Map<string, number>;
}) {
  const side = teamSide(game, teamCode);
  const rank = ranks?.get(side.opponent.code);
  const label = game.played
    ? `Round ${game.round}, ${side.won ? "won" : "lost"} ${side.teamScore}–${side.opponentScore} ${
        side.isHome ? "vs" : "at"
      } ${side.opponent.name}: game details`
    : `Round ${game.round}, ${side.isHome ? "home" : "away"} against ${side.opponent.name}, ${formatGameDate(game.date)}: game details`;

  return (
    <li>
      <Link
        href={`/games/${game.gameCode}`}
        aria-label={label}
        className="group -mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5 font-semibold group-hover:text-accent-ink">
            <VenueIcon home={side.isHome} className="w-4" />
            <ClubCrest team={side.opponent} className="size-5 shrink-0" width={40} />
            <ClubName team={side.opponent} />
            {rank != null && (
              <span className="shrink-0 text-xs font-normal text-ink-faint">
                ({rank})
              </span>
            )}
          </span>
          <span className="truncate pl-[1.375rem] text-[11px] leading-tight text-ink-muted">
            {game.played ? formatDayMonth(game.date) : formatGameDate(game.date)} · Round{" "}
            {game.round}
          </span>
        </span>
        {game.played ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 font-display text-lg font-bold whitespace-nowrap">
            <span
              className={`rounded-sm px-1 font-sans text-[11px] font-bold text-white ${
                side.won ? "bg-win" : "bg-loss"
              }`}
            >
              {side.won ? "W" : "L"}
            </span>
            <span className="tabular-nums">
              {side.teamScore}–{side.opponentScore}
            </span>
          </span>
        ) : (
          <span className="shrink-0 font-display text-lg font-bold text-ink-muted tabular-nums group-hover:text-accent-ink">
            {formatTime(game.date)}
          </span>
        )}
      </Link>
    </li>
  );
}
