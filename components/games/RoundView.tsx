import Link from "next/link";

import { getRoundOptions, getScheduleTeams, type RoundData } from "@/lib/data/rounds";
import { getStandings } from "@/lib/data/standings";
import { formatDayMonth } from "@/lib/euroleague/format";
import { rankMap } from "@/lib/stats/standings";

import { GameList } from "./GameList";
import { GamesFilters } from "./GamesFilters";

/**
 * One round of the games index: title with previous/next arrows, the pickers
 * and the games. Used by /games (the current round) and /games/round/[n].
 * Everything comes from the season entry the page already read.
 */
export async function RoundView({
  data,
  currentRound,
}: {
  data: RoundData;
  /** The round /games opens on (in progress or next), from `getCurrentRound()`. */
  currentRound: number | null;
}) {
  const current = data.round === currentRound;
  const [rounds, teams, standings] = await Promise.all([
    getRoundOptions(),
    getScheduleTeams(),
    getStandings(),
  ]);
  const index = rounds.findIndex((r) => r.round === data.round);
  const prev = rounds[index - 1]?.round;
  const next = rounds[index + 1]?.round;
  const played = data.games.filter((g) => g.played).length;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <h1 className="font-display text-5xl leading-none font-extrabold uppercase sm:text-6xl">
            {data.label}
          </h1>
          <nav aria-label="Rounds" className="flex shrink-0 gap-1.5">
            <RoundArrow round={prev} direction="prev" />
            <RoundArrow round={next} direction="next" />
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-muted">
          {current && (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-sm font-semibold text-accent-ink">
              {played > 0 && played < data.games.length ? "In progress" : "Current round"}
            </span>
          )}
          <span>{summary(data, played)}</span>
          {!current && currentRound != null && (
            // min-h-11: a 44px tap target on phones, without a heavier look.
            <Link
              href="/games"
              className="inline-flex min-h-11 items-center rounded-md font-semibold text-accent-ink underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
            >
              Go to current round ({currentRound})
            </Link>
          )}
        </div>
      </header>

      <GamesFilters
        rounds={rounds}
        teams={teams.map((t) => ({ code: t.code.toLowerCase(), name: t.shortName }))}
        round={data.round}
        team={null}
        currentRound={currentRound}
      />

      <GameList
        games={data.games}
        empty="No games in this round."
        ranks={rankMap(standings)}
        from={`/games/round/${data.round}`}
      />
    </div>
  );
}

/** "10 games, 2 Oct to 4 Oct, 4 played" */
function summary({ games }: RoundData, played: number): string {
  if (games.length === 0) return "";
  const first = formatDayMonth(games[0].date);
  const last = formatDayMonth(games.at(-1)!.date);
  const days = first === last ? first : `${first} to ${last}`;
  const status =
    played === games.length
      ? "all played"
      : played === 0
        ? "none played yet"
        : `${played} played`;
  return `${games.length} games, ${days}, ${status}`;
}

function RoundArrow({
  round,
  direction,
}: {
  round: number | undefined;
  direction: "prev" | "next";
}) {
  const label = direction === "prev" ? "Previous round" : "Next round";
  const icon = (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
      <path
        d={direction === "prev" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  const base = "grid h-11 w-11 place-items-center rounded-full ring-1 ring-line";

  if (round == null) {
    return (
      <span aria-disabled className={`${base} text-ink-faint opacity-50`} title={label}>
        <span className="sr-only">{label}</span>
        {icon}
      </span>
    );
  }
  return (
    <Link
      href={`/games/round/${round}`}
      aria-label={`${label} (${round})`}
      className={`${base} bg-paper text-ink transition-colors outline-none hover:bg-accent hover:ring-accent focus-visible:ring-2 focus-visible:ring-accent`}
    >
      {icon}
    </Link>
  );
}
