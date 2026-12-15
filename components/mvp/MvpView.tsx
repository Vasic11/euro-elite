import Link from "next/link";

import { StatsShell } from "@/components/stats/StatsShell";
import { getMonthRace, getSeasonRace } from "@/lib/data/mvp";
import { getSeason } from "@/lib/data/season";
import { formatDayMonth } from "@/lib/euroleague/format";
import {
  MONTH_MIN_SHARE,
  MONTH_TEAM_BASE,
  SEASON_MIN_SHARE,
  SEASON_RANK_STEP,
} from "@/lib/stats/mvp";
import { MVP_MONTHS, type MvpMonth, monthProgress } from "@/lib/stats/mvpMonths";

import { MvpList } from "./MvpList";
import { MonthStatus, WinnerNote } from "./RaceNotes";

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** /mvp and /mvp/[month]: the month race, the season race and how both are ranked. */
export async function MvpView({ month }: { month: MvpMonth }) {
  const [race, season, { schedule }] = await Promise.all([
    getMonthRace(month),
    getSeasonRace(),
    getSeason(),
  ]);

  return (
    <StatsShell
      active="/mvp"
      title="MVP race"
      description="Our ranking for the league's MVP of the Month and the season MVP. The league picks the monthly award and the season MVP is a vote, so this is an index, not a prediction."
    >
      <div className="space-y-10">
        <nav aria-label="Months" className="flex flex-wrap gap-2">
          {MVP_MONTHS.map((m) => {
            const selected = m.key === month.key;
            const started = monthProgress(m, schedule).started > 0;
            return (
              <Link
                key={m.key}
                href={`/mvp/${m.key}`}
                aria-current={selected ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 font-display text-lg font-semibold ring-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  selected
                    ? "bg-ink text-paper ring-ink"
                    : started
                      ? "bg-paper text-ink ring-line hover:ring-ink"
                      : "bg-paper text-ink-faint ring-line hover:text-ink"
                }`}
              >
                {m.label}
              </Link>
            );
          })}
        </nav>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="space-y-3 rounded-lg bg-paper p-5 ring-1 ring-line">
            <h2 className="font-display text-3xl font-extrabold uppercase">
              MVP of the Month
            </h2>
            <MonthStatus race={race} />
            {race.entries.length > 0 ? (
              <MvpList entries={race.entries} kind="month" limit={10} detailed />
            ) : (
              <div className="rounded-md bg-canvas px-5 py-8 text-center">
                <p className="font-display text-2xl font-bold">
                  Starts with round {month.firstRound}
                </p>
                <p className="mt-1 text-ink-muted">
                  {race.startsOn
                    ? `First games on ${formatDayMonth(race.startsOn)}. `
                    : ""}
                  The ranking appears after the first game.
                </p>
              </div>
            )}
            <WinnerNote race={race} />
            {!month.confirmed && (
              <p className="text-sm text-ink-faint">
                Rounds {month.firstRound}–{month.lastRound} are our reading of the
                schedule. The league has not announced this month&apos;s rounds yet.
              </p>
            )}
          </section>

          <section
            id="season"
            className="scroll-mt-24 space-y-3 rounded-lg bg-paper p-5 ring-1 ring-line"
          >
            <h2 className="font-display text-3xl font-extrabold uppercase">Season MVP</h2>
            <p className="text-sm text-ink-muted">
              Regular season,{" "}
              {season.roundsPlayed === 1 ? "1 round" : `${season.roundsPlayed} rounds`}{" "}
              played
            </p>
            {season.entries.length > 0 ? (
              <MvpList entries={season.entries} kind="season" limit={10} detailed />
            ) : (
              <p className="py-6 text-center text-ink-muted">No games played yet.</p>
            )}
          </section>
        </div>

        <section className="max-w-3xl space-y-4">
          <h2 className="font-display text-3xl font-extrabold uppercase">
            How it&apos;s calculated
          </h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <h3 className="font-display text-xl font-bold">MVP of the Month</h3>
              <p className="text-ink-muted">
                Average PIR in the month&apos;s rounds, times a team factor from{" "}
                {MONTH_TEAM_BASE} (no wins) to 1.0 (every game won). Like the league, a
                month is a set of rounds, so October includes the September rounds. A
                player needs {percent(MONTH_MIN_SHARE)} of his club&apos;s games in the
                month.
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-xl font-bold">Season MVP</h3>
              <p className="text-ink-muted">
                Average PIR, times the square root of the share of his club&apos;s games
                he played, minus {SEASON_RANK_STEP * 100}% for each place his club is
                below first in the table. A player needs {percent(SEASON_MIN_SHARE)} of
                his club&apos;s games.
              </p>
            </div>
          </div>
          <p className="text-sm text-ink-faint">
            Regular season only. Ties go to points per game. Numbers update after every
            round.
          </p>
        </section>
      </div>
    </StatsShell>
  );
}
