import Link from "next/link";

import { formatDayMonth, formatGameDate, formatTime } from "@/lib/euroleague/format";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { syncedScore } from "@/lib/stats/live";

import { LiveRowSide } from "./LiveRowSide";
import { LiveTime } from "./LiveTime";
import { MatchRowSide } from "./MatchRowSide";

/**
 * One game as a dense row (about 52 px): a narrow column on the left with the
 * tip-off time ("FT" or "OT" once played), then home and away on two lines,
 * each with crest, full club name (cut with "…") and score. The winner is
 * bold, the loser muted. The whole row is one link to the game page.
 *
 * `showDate` puts the day above the time, for lists without day headers (the
 * home page round card, one club's season). While a game is live by the
 * live data (`LiveTime`, `LiveRowSide`: one shared poll of /api/live) the
 * time becomes the period and clock and the scores follow the game, with the
 * winner bold once it is over; before the first answer a skeleton, or a red
 * "LIVE" with the score a sync stored (`useLiveView`). `ranks` adds each club's place in
 * the table after its name ("Paris (8)").
 */
export function MatchRow({
  game,
  showDate = false,
  highlight,
  ranks,
}: {
  game: ScheduledGame;
  showDate?: boolean;
  /** Code of the club the list is about: its name is bold. */
  highlight?: string;
  /** Place in the table by club code. */
  ranks?: Map<string, number>;
}) {
  const { played, homeScore, awayScore } = game;
  // A game in progress: the score the last sync stored, if any
  const running = played ? null : syncedScore(game);
  const label = played
    ? `${game.home.name} ${homeScore}, ${game.away.name} ${awayScore}: game details`
    : `${game.home.name} vs ${game.away.name}, ${formatGameDate(game.date)}: game details`;

  return (
    <Link
      href={`/games/${game.gameCode}`}
      aria-label={label}
      className="grid min-h-13 grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-x-2 py-1 pr-4 pl-2 transition-colors outline-none hover:bg-canvas focus-visible:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
    >
      <span className="text-center text-xs leading-tight text-ink-muted tabular-nums">
        {showDate && <span className="block">{formatDayMonth(game.date)}</span>}
        <span className={`block font-semibold ${played ? "" : "text-ink"}`}>
          {played ? (
            game.overtime ? (
              "OT"
            ) : (
              "FT"
            )
          ) : (
            <LiveTime
              gameCode={game.gameCode}
              date={game.date}
              homeScore={homeScore}
              awayScore={awayScore}
            >
              {formatTime(game.date)}
            </LiveTime>
          )}
        </span>
      </span>
      <span className="min-w-0">
        {played ? (
          <>
            <MatchRowSide
              team={game.home}
              score={homeScore}
              result={homeScore > awayScore ? "won" : "lost"}
              highlight={game.home.code === highlight}
              rank={ranks?.get(game.home.code)}
            />
            <MatchRowSide
              team={game.away}
              score={awayScore}
              result={awayScore > homeScore ? "won" : "lost"}
              highlight={game.away.code === highlight}
              rank={ranks?.get(game.away.code)}
            />
          </>
        ) : (
          <>
            <LiveRowSide
              gameCode={game.gameCode}
              date={game.date}
              side={0}
              fallback={running?.[0] ?? null}
              team={game.home}
              highlight={game.home.code === highlight}
              rank={ranks?.get(game.home.code)}
            />
            <LiveRowSide
              gameCode={game.gameCode}
              date={game.date}
              side={1}
              fallback={running?.[1] ?? null}
              team={game.away}
              highlight={game.away.code === highlight}
              rank={ranks?.get(game.away.code)}
            />
          </>
        )}
      </span>
    </Link>
  );
}
