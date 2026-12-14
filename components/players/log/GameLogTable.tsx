import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { STRETCHED_LINK, StatTable } from "@/components/players/stats/StatTable";
import { formatDayMonth } from "@/lib/euroleague/format";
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
 * Game log with every box score column (`StatTable`), newest first. The first
 * column is the opponent (crest and TV code link to the club), vs/@, date and
 * round; the result opens the game and its link covers the whole row. An
 * optional last row holds the averages of the games shown.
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
      emphasize={(i) => i.kind === "average"}
      lead={{
        header: "Game",
        cell: (i) =>
          i.kind === "average" ? (
            <span className="font-semibold">{average}</span>
          ) : (
            // Date, round and vs/@ are plain text: a click there falls through
            // to the row's game link. Only the opponent opens the club.
            <span className="flex items-center gap-2 font-semibold">
              <span className="w-14 shrink-0 text-xs leading-tight font-normal text-ink-muted">
                <span className="block text-ink">{formatDayMonth(i.game.date)}</span>
                Round {i.game.round}
              </span>
              <span className="w-4 text-xs font-normal text-ink-faint">
                {i.game.isHome ? "vs" : "@"}
              </span>
              <Link
                href={`/teams/${i.game.opponent.code.toLowerCase()}`}
                aria-label={`${i.game.opponent.name}: club page`}
                className="group/opp pointer-events-auto relative z-10 -my-1 flex items-center gap-2 rounded-sm py-1 pr-1 hover:text-accent-ink"
              >
                <ClubCrest team={i.game.opponent} width={44} className="size-[22px]" />
                {/* TV code (full name on hover): every column fits the card. */}
                <abbr
                  title={i.game.opponent.name}
                  className="no-underline group-hover/opp:underline"
                >
                  {i.game.opponentTvCode}
                </abbr>
              </Link>
            </span>
          ),
      }}
      extra={[
        {
          header: "Result",
          cell: (i) =>
            i.kind === "game" ? (
              <Link
                href={`/games/${i.game.gameCode}`}
                aria-label={gameLabel(i.game)}
                className={`group-hover/row:text-accent-ink ${STRETCHED_LINK}`}
              >
                <ResultMark game={i.game} />
              </Link>
            ) : null,
        },
      ]}
    />
  );
}
