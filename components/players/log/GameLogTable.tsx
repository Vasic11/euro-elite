import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { STRETCHED_LINK, StatTable } from "@/components/players/stats/StatTable";
import { formatDayMonth } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { type PlayerGameLine, type StatRow, statRow } from "@/lib/stats/boxScore";

import { VenueIcon } from "./VenueIcon";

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

/** W/L and the score: never cut, never wrapped. */
export function ResultBadge({ game: g }: { game: PlayerGameLine }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span
        className={`rounded-sm px-1 text-[11px] font-bold text-white ${g.won ? "bg-win" : "bg-loss"}`}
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
 * Second line of a game cell: "3 Dec · R15", and W/L with the score when
 * there is no Result column (`result`: always, or only below `lg`). Short of
 * room, the date gives way ("…"); the result never does.
 */
export function GameMeta({
  game: g,
  result = "never",
}: {
  game: PlayerGameLine;
  result?: "never" | "below-lg";
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[11px] leading-tight text-ink-muted">
      <span className="min-w-0 truncate">
        {formatDayMonth(g.date)} · R{g.round}
      </span>
      {result === "below-lg" && (
        <span className="shrink-0 lg:hidden">
          <ResultBadge game={g} />
        </span>
      )}
    </span>
  );
}

/**
 * Game log with every box score column (`StatTable`), newest first. The first
 * cell: home/away icon and the opponent (crest and name link to the club),
 * under them date and round. The Result column (W/L and score) is the game's
 * link, its overlay covering the whole row. An optional last row holds the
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
      emphasize={(i) => i.kind === "average"}
      lead={{
        header: "Game",
        cell: (i) =>
          i.kind === "average" ? (
            <span className="font-semibold">{average}</span>
          ) : (
            // Icon and date are plain text: a click there falls through to
            // the row's game link. Only the opponent opens the club.
            <span className="flex w-40 flex-col gap-0.5 lg:w-44">
              <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                <VenueIcon home={i.game.isHome} className="w-4" />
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
                <ResultBadge game={i.game} />
              </Link>
            ) : null,
        },
      ]}
    />
  );
}
