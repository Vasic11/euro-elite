import Link from "next/link";

import { StatsShell } from "@/components/stats/StatsShell";
import {
  getMonthRace,
  getSeasonRace,
  type MonthRace,
  type MvpEntry,
} from "@/lib/data/mvp";
import { getSeason } from "@/lib/data/season";
import { formatDayMonth } from "@/lib/euroleague/format";
import {
  MONTH_MIN_SHARE,
  MONTH_TEAM_BASE,
  SEASON_MIN_SHARE,
  SEASON_RANK_STEP,
} from "@/lib/stats/mvp";
import { MVP_MONTHS, type MvpMonth, monthProgress } from "@/lib/stats/mvpMonths";

import { type MonthItem, MonthNav } from "./MonthNav";
import { MvpHero } from "./MvpHero";
import { MvpList } from "./MvpList";
import { MvpSwitch } from "./MvpSwitch";
import { MonthStatus, WinnerNote } from "./RaceNotes";

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** /mvp and /mvp/[month]: the month race, the season race and how both are ranked. */
export async function MvpView({ month }: { month: MvpMonth }) {
  const [race, season, { schedule }] = await Promise.all([
    getMonthRace(month),
    getSeasonRace(),
    getSeason(),
  ]);
  const previousMonth = MVP_MONTHS[MVP_MONTHS.indexOf(month) - 1];
  // Same cached lines as this month: no extra read.
  const previous =
    race.entries.length === 0 && previousMonth ? await getMonthRace(previousMonth) : null;

  const months: MonthItem[] = MVP_MONTHS.map((m) => ({
    key: m.key,
    label: m.label,
    state:
      m.key === month.key
        ? "selected"
        : monthProgress(m, schedule).started > 0
          ? "open"
          : "future",
  }));

  return (
    <StatsShell
      active="/mvp"
      title="MVP race"
      description="Our ranking for the league's MVP of the Month and the season MVP. The league picks the monthly award and the season MVP is a vote, so this is an index, not a prediction."
    >
      <div className="space-y-10">
        <MvpSwitch
          months={<MonthNav months={months} />}
          month={
            <section className="space-y-3 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-5">
              <h2 className="font-display text-3xl font-extrabold uppercase">
                MVP of the Month
              </h2>
              <MonthStatus race={race} />
              {race.entries.length > 0 ? (
                <Race entries={race.entries} kind="month" />
              ) : (
                <div className="rounded-md bg-canvas px-4 py-3">
                  <p className="font-display text-xl font-bold">
                    Starts with round {month.firstRound}
                    {race.startsOn && (
                      <span className="font-sans text-sm font-normal text-ink-muted">
                        {" "}
                        · first games on {formatDayMonth(race.startsOn)}
                      </span>
                    )}
                  </p>
                  {previous && <PreviousMonth race={previous} />}
                </div>
              )}
              <WinnerNote race={race} />
              {!month.confirmed && (
                <p className="text-sm text-ink-muted">
                  Rounds {month.firstRound}–{month.lastRound} are our reading of the
                  schedule. The league has not announced this month&apos;s rounds yet.
                </p>
              )}
            </section>
          }
          season={
            <section
              id="season"
              className="scroll-mt-24 space-y-3 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-5"
            >
              <h2 className="font-display text-3xl font-extrabold uppercase">
                Season MVP
              </h2>
              <p className="text-sm text-ink-muted">
                Regular season,{" "}
                {season.roundsPlayed === 1 ? "1 round" : `${season.roundsPlayed} rounds`}{" "}
                played
              </p>
              {season.entries.length > 0 ? (
                <Race entries={season.entries} kind="season" />
              ) : (
                <p className="py-6 text-center text-ink-muted">No games played yet.</p>
              )}
            </section>
          }
        />

        <details className="group max-w-3xl rounded-lg bg-paper ring-1 ring-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-4 font-display text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-5 [&::-webkit-details-marker]:hidden">
            How it&apos;s calculated
            <svg
              viewBox="0 0 12 12"
              aria-hidden
              className="size-3 fill-none stroke-current stroke-2 text-ink-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
            >
              <path d="M2 4.5l4 4 4-4" />
            </svg>
          </summary>
          <div className="space-y-4 border-t border-line px-4 pt-4 pb-5 sm:px-5">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold">MVP of the Month</h3>
                <p className="text-ink-muted">
                  Average PIR in the month&apos;s rounds, times a team factor from{" "}
                  {MONTH_TEAM_BASE} (no wins) to 1.0 (every game won). Like the league, a
                  month is a set of rounds, so October includes the September rounds. A
                  player needs {percent(MONTH_MIN_SHARE)} of his club&apos;s games in the
                  month.
                </p>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold">Season MVP</h3>
                <p className="text-ink-muted">
                  Average PIR, times the square root of the share of his club&apos;s games
                  he played, minus {SEASON_RANK_STEP * 100}% for each place his club is
                  below first in the table. A player needs {percent(SEASON_MIN_SHARE)} of
                  his club&apos;s games.
                </p>
              </div>
            </div>
            <p className="text-sm text-ink-muted">
              Regular season only. Ties go to points per game. Numbers update after every
              round.
            </p>
          </div>
        </details>
      </div>
    </StatsShell>
  );
}

/** The leader as a big card, then places 2-10, their bars measured against #1. */
function Race({ entries, kind }: { entries: MvpEntry[]; kind: "month" | "season" }) {
  const [leader, ...rest] = entries;
  return (
    <div className="space-y-2">
      <MvpHero entry={leader} kind={kind} />
      {rest.length > 0 && (
        <MvpList entries={rest} kind={kind} limit={9} detailed top={leader.index} />
      )}
    </div>
  );
}

/** Who won the month before, for a month that has not started. */
function PreviousMonth({ race }: { race: MonthRace }) {
  const ours = race.entries[0];
  const name = (text: string, href: string | null) =>
    href ? (
      <Link
        href={href}
        className="font-semibold text-ink underline-offset-4 hover:text-accent-ink hover:underline"
      >
        {text}
      </Link>
    ) : (
      <span className="font-semibold text-ink">{text}</span>
    );
  if (race.winner) {
    return (
      <p className="mt-1 text-sm text-ink-muted">
        {race.month.label}: the league named {name(race.winner.name, race.winner.href)}{" "}
        MVP of the Month.
      </p>
    );
  }
  if (!ours) return null;
  return (
    <p className="mt-1 text-sm text-ink-muted">
      {race.month.label}: {name(ours.name, ours.href)} led our index (
      {ours.index.toFixed(1)}).
    </p>
  );
}
