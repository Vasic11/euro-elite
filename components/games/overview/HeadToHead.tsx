import Link from "next/link";

import type { GameDetail } from "@/lib/data/types";
import { clubColor } from "@/lib/euroleague/clubColors";
import { seasonLabel } from "@/lib/euroleague/config";
import { formatDayMonth } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { type HeadToHead as H2H, type Meeting, phaseLabel } from "@/lib/stats/h2h";

import { Card } from "./parts";

/** The first season the history has (the API has no games before it). */
const RECORDS_SINCE = seasonLabel("E2000");

/**
 * Head-to-head of the two clubs: the all-time record (since 2000-01), the
 * latest meetings with season and phase, and before the game the meetings of
 * this season still to come. The game on the page is never counted. Only this
 * season's games link to a page: older ones have none on the site.
 */
export function HeadToHead({ game, h2h }: { game: GameDetail; h2h: H2H }) {
  const teams = new Map<string, TeamSummary>([
    [game.home.team.code, game.home.team],
    [game.away.team.code, game.away.team],
  ]);
  const name = (code: string) => teams.get(code)?.shortName ?? code;
  const upcoming = game.played ? [] : h2h.upcoming;

  return (
    <Card title="Head to head">
      {h2h.total === 0 ? (
        <p className="text-ink-muted">
          No other EuroLeague meeting on record (results since {RECORDS_SINCE}).
        </p>
      ) : (
        <>
          <Record h2h={h2h} home={game.home.team} away={game.away.team} />
          <ul className="space-y-1 border-t border-line pt-4">
            {h2h.recent.map((m) => (
              <li key={`${m.season}-${m.gameCode}`}>
                <MeetingRow meeting={m} name={name} />
              </li>
            ))}
          </ul>
        </>
      )}

      {upcoming.length > 0 && (
        <div className="space-y-1 border-t border-line pt-4">
          <h3 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
            Later this season
          </h3>
          <ul>
            {upcoming.map((g) => (
              <li key={g.gameCode}>
                <Link
                  href={`/games/${g.gameCode}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded px-2 py-1.5 hover:bg-canvas"
                >
                  <span className="text-sm text-ink-muted">{formatDayMonth(g.date)}</span>
                  <span className="font-display text-lg font-bold">
                    {g.home.shortName} vs {g.away.shortName}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** "Real Madrid 22 — 18 Barcelona", a bar split by wins, and how many games. */
function Record({ h2h, home, away }: { h2h: H2H; home: TeamSummary; away: TeamSummary }) {
  const homeWins = h2h.home.wins;
  const awayWins = h2h.away.wins;
  const homeShare = (homeWins / h2h.total) * 100;
  // The club with more wins in full ink, the other muted; both in ink on a tie.
  const tone = (wins: number, other: number) =>
    wins < other ? "text-ink-muted" : "text-ink";

  return (
    <div className="mx-auto max-w-3xl space-y-2">
      <p
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6"
        aria-label={`${home.shortName} ${homeWins} wins, ${away.shortName} ${awayWins} wins`}
      >
        <span className="truncate font-display text-lg font-bold uppercase sm:text-xl">
          {home.shortName}
        </span>
        <span className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl">
          <span className={tone(homeWins, awayWins)}>{homeWins}</span>
          <span className="px-2 text-ink-faint sm:px-3">–</span>
          <span className={tone(awayWins, homeWins)}>{awayWins}</span>
        </span>
        <span className="truncate text-right font-display text-lg font-bold uppercase sm:text-xl">
          {away.shortName}
        </span>
      </p>
      {/* A small gap between the two parts keeps them apart when both clubs are black. */}
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {homeWins > 0 && (
          <div
            className="rounded-l-full"
            style={{ width: `${homeShare}%`, backgroundColor: clubColor(home.code) }}
          />
        )}
        {awayWins > 0 && (
          <div
            className="flex-1 rounded-r-full"
            style={{ backgroundColor: clubColor(away.code) }}
          />
        )}
      </div>
      <p className="text-center text-sm text-ink-muted">
        {h2h.total} EuroLeague {h2h.total === 1 ? "game" : "games"}
        {h2h.firstSeason && ` since ${seasonLabel(h2h.firstSeason)}`}
      </p>
    </div>
  );
}

/**
 * One meeting. Score first in the markup (and on top on mobile), the season,
 * phase and date beside it on wider screens. A link only for this season.
 */
function MeetingRow({
  meeting: m,
  name,
}: {
  meeting: Meeting;
  name: (code: string) => string;
}) {
  const homeWon = m.homeScore > m.awayScore;
  const content = (
    <>
      <span className="font-display text-lg font-bold">
        <span className={homeWon ? "text-ink" : "text-ink-muted"}>{name(m.home)}</span>{" "}
        <span className="tabular-nums">
          <span className={homeWon ? "text-ink" : "text-ink-muted"}>{m.homeScore}</span>
          <span className="text-ink-faint">–</span>
          <span className={homeWon ? "text-ink-muted" : "text-ink"}>{m.awayScore}</span>
        </span>{" "}
        <span className={homeWon ? "text-ink-muted" : "text-ink"}>{name(m.away)}</span>
      </span>
      <span className="text-sm text-ink-muted">
        {seasonLabel(m.season)} · {phaseLabel(m.phase, m.stage)} ·{" "}
        {formatDayMonth(m.date)}
      </span>
    </>
  );
  const layout =
    "flex min-h-11 flex-col justify-center gap-0.5 rounded px-2 py-1.5 sm:flex-row-reverse sm:items-baseline sm:justify-between sm:gap-4";

  return m.thisSeason ? (
    <Link href={`/games/${m.gameCode}`} className={`${layout} hover:bg-canvas`}>
      {content}
    </Link>
  ) : (
    <div className={layout}>{content}</div>
  );
}
