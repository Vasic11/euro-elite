import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { formatGameDate } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";

/**
 * The games of one round as a list of compact cards (never a sideways strip).
 * Each card is ONE link to its game: two lines, home on top, crest, club code
 * and score; the winner in bold, the loser muted. A game not yet played shows
 * its tip-off time (Belgrade, like everywhere on the site).
 */
export function RoundGames({ games }: { games: ScheduledGame[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
      {games.map((game) => (
        <li key={game.gameCode}>
          <GameCard game={game} />
        </li>
      ))}
    </ul>
  );
}

function GameCard({ game }: { game: ScheduledGame }) {
  const { played, homeScore, awayScore } = game;
  const label = played
    ? `${game.home.name} ${homeScore}, ${game.away.name} ${awayScore}: game details`
    : `${game.home.name} vs ${game.away.name}, ${formatGameDate(game.date)}: game details`;

  return (
    <Link
      href={`/games/${game.gameCode}`}
      aria-label={label}
      className="group flex items-center gap-4 rounded-lg bg-paper px-4 py-2.5 ring-1 ring-line transition-[box-shadow] duration-200 outline-none hover:ring-ink/25 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <Side
          team={game.home}
          score={played ? homeScore : null}
          result={played ? (homeScore > awayScore ? "won" : "lost") : null}
        />
        <Side
          team={game.away}
          score={played ? awayScore : null}
          result={played ? (awayScore > homeScore ? "won" : "lost") : null}
        />
      </div>
      {!played && (
        <span className="shrink-0 text-right text-sm leading-tight text-ink-muted">
          <TipOff iso={game.date} />
        </span>
      )}
    </Link>
  );
}

function Side({
  team,
  score,
  result,
}: {
  team: TeamSummary;
  score: number | null;
  result: "won" | "lost" | null;
}) {
  const tone = result === "lost" ? "text-ink-muted" : "text-ink";
  return (
    <div className={`flex items-center gap-2.5 ${tone}`}>
      <span className="flex size-6 shrink-0 items-center justify-center [&_img]:size-6">
        <ClubCrest team={team} />
      </span>
      <span
        title={team.name}
        className={`flex-1 truncate font-display text-lg leading-tight ${
          result === "won" ? "font-extrabold" : "font-semibold"
        }`}
      >
        {team.code}
      </span>
      {score != null && (
        <span
          className={`font-display text-xl leading-tight tabular-nums ${
            result === "won" ? "font-extrabold" : "font-semibold"
          }`}
        >
          {score}
        </span>
      )}
    </div>
  );
}

/** "Thu 11 Dec, 20:30" split into the day on top and the time under it. */
function TipOff({ iso }: { iso: string }) {
  const [day, time] = formatGameDate(iso).split(", ");
  return (
    <>
      <span className="block">{day}</span>
      <span className="block font-display text-lg font-bold text-ink">{time}</span>
    </>
  );
}
