import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { formatGameDate } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";

/**
 * The games of one round in ONE card, a thin line between games (never a
 * sideways strip). Each game is one link: home on top, away under it, crest,
 * club name (the short name the standings use, cut with "…" when too long)
 * and score; the winner bold, the loser muted. The score and the tip-off
 * time never shrink, so they always stay visible on the right.
 */
export function RoundGames({ games }: { games: ScheduledGame[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {games.map((game) => (
        <li key={game.gameCode}>
          <GameLink game={game} />
        </li>
      ))}
    </ul>
  );
}

function GameLink({ game }: { game: ScheduledGame }) {
  const { played, homeScore, awayScore } = game;
  const label = played
    ? `${game.home.name} ${homeScore}, ${game.away.name} ${awayScore}: game details`
    : `${game.home.name} vs ${game.away.name}, ${formatGameDate(game.date)}: game details`;

  return (
    <Link
      href={`/games/${game.gameCode}`}
      aria-label={label}
      className="group flex items-center gap-3 px-4 py-2.5 transition-colors outline-none hover:bg-canvas focus-visible:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
    >
      <div className="min-w-0 flex-1">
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
        <span className="shrink-0 text-right text-sm leading-tight whitespace-nowrap text-ink-muted">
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
  const weight = result === "won" ? "font-extrabold" : "font-semibold";
  return (
    <div
      className={`flex h-7 min-w-0 items-center gap-2.5 ${
        result === "lost" ? "text-ink-muted" : "text-ink"
      }`}
    >
      <span className="flex size-5 shrink-0 items-center justify-center [&_img]:size-5">
        <ClubCrest team={team} />
      </span>
      <span
        className={`min-w-0 flex-1 truncate font-display text-lg leading-tight ${weight}`}
      >
        {team.shortName}
      </span>
      {score != null && (
        <span
          className={`shrink-0 font-display text-xl leading-tight tabular-nums ${weight}`}
        >
          {score}
        </span>
      )}
    </div>
  );
}

/** "Thu 11 Dec, 20:30": the day on top, the time under it. */
function TipOff({ iso }: { iso: string }) {
  const [day, time] = formatGameDate(iso).split(", ");
  return (
    <>
      <span className="block">{day}</span>
      <span className="block font-display text-lg font-bold text-ink">{time}</span>
    </>
  );
}
