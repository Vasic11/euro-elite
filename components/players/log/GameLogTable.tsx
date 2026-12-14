import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { StatTable } from "@/components/players/stats/StatTable";
import { formatDayMonth } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { type PlayerGameLine, type StatRow, statRow } from "@/lib/stats/boxScore";

type Item = { kind: "game"; game: PlayerGameLine } | { kind: "average"; row: StatRow };

/** "W 85–80" in the win/loss colors. */
export function ResultMark({ game: g }: { game: PlayerGameLine }) {
  return (
    <>
      <span
        className={`mr-1.5 inline-block w-5 rounded-sm text-center text-xs font-bold text-white ${
          g.won ? "bg-win" : "bg-loss"
        }`}
      >
        {g.won ? "W" : "L"}
      </span>
      <span className="tabular-nums">
        {g.teamScore}–{g.opponentScore}
      </span>
    </>
  );
}

export const gameLabel = (g: PlayerGameLine) =>
  `Round ${g.round}, ${g.won ? "won" : "lost"} ${g.teamScore}–${g.opponentScore} ${
    g.isHome ? "vs" : "at"
  } ${g.opponent.shortName}: game details`;

/**
 * The club's name as in the standings: short below `lg`, full from it; cut
 * with "…" only when it really does not fit.
 */
export function ClubName({ team }: { team: TeamSummary }) {
  return (
    <>
      <span className="min-w-0 truncate lg:hidden">{team.shortName}</span>
      <span className="hidden min-w-0 truncate lg:inline">{team.name}</span>
    </>
  );
}

/** Second line of a game cell: "3 Dec · R15", then W/L and the score. */
export function GameMeta({ game: g }: { game: PlayerGameLine }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] leading-tight whitespace-nowrap text-ink-muted">
      <span>
        {formatDayMonth(g.date)} · R{g.round}
      </span>
      <span
        className={`rounded-sm px-1 font-bold text-white ${g.won ? "bg-win" : "bg-loss"}`}
      >
        {g.won ? "W" : "L"}
      </span>
      <span className="text-ink tabular-nums">
        {g.teamScore}–{g.opponentScore}
      </span>
    </span>
  );
}

/**
 * Game log with every box score column (`StatTable`), newest first. The first
 * cell has two lines: vs/@ and the opponent (crest and name link to the club),
 * then date, round, W/L and score. The game's link is the minutes cell, its
 * overlay covering the whole row (`rowLink`). An optional last row holds the
 * averages of the games shown.
 */
export function GameLogTable({
  caption,
  games,
  average,
}: {
  caption: string;
  games: PlayerGameLine[];
  /** Label of the averages row; none without it. */
  average?: string;
}) {
  const averageRow = average
    ? statRow(
        games.map((g) => g.line),
        "averages",
      )
    : null;
  const items: Item[] = [
    ...games.map((game): Item => ({ kind: "game", game })),
    ...(averageRow ? [{ kind: "average", row: averageRow } as const] : []),
  ];

  return (
    <StatTable
      caption={caption}
      items={items}
      getKey={(i) => (i.kind === "game" ? String(i.game.gameCode) : "average")}
      getRow={(i) => (i.kind === "game" ? statRow([i.game.line], "totals")! : i.row)}
      variant="games"
      linkedRows
      rowLink={(i) =>
        i.kind === "game"
          ? { href: `/games/${i.game.gameCode}`, label: gameLabel(i.game) }
          : null
      }
      emphasize={(i) => i.kind === "average"}
      lead={{
        header: "Game",
        cell: (i) =>
          i.kind === "average" ? (
            <span className="font-semibold">{average}</span>
          ) : (
            // vs/@, date and result are plain text: a click there falls
            // through to the row's game link. Only the opponent opens the club.
            <span className="flex w-40 flex-col gap-0.5 lg:w-56">
              <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                <span className="w-4 shrink-0 text-xs font-normal text-ink-faint">
                  {i.game.isHome ? "vs" : "@"}
                </span>
                <Link
                  href={`/teams/${i.game.opponent.code.toLowerCase()}`}
                  aria-label={`${i.game.opponent.name}: club page`}
                  className="pointer-events-auto relative z-10 -my-0.5 flex min-w-0 items-center gap-1.5 rounded-sm py-0.5 pr-1 hover:text-accent-ink hover:underline"
                >
                  <ClubCrest
                    team={i.game.opponent}
                    width={40}
                    className="size-5 shrink-0"
                  />
                  <ClubName team={i.game.opponent} />
                </Link>
              </span>
              <span className="pl-[1.375rem]">
                <GameMeta game={i.game} />
              </span>
            </span>
          ),
      }}
    />
  );
}
