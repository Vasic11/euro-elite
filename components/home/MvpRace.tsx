import Link from "next/link";

import { MvpList } from "@/components/mvp/MvpList";
import { MonthStatus, WinnerNote } from "@/components/mvp/RaceNotes";
import type { MonthRace, SeasonRace } from "@/lib/data/mvp";
import type { MvpMonth } from "@/lib/stats/mvpMonths";

/** Home: MVP of the Month and Season MVP, top 3 each, by our index. */
export function MvpRace({
  month,
  nextMonth,
  season,
}: {
  month: MonthRace;
  /** Set when the next month has not started yet. */
  nextMonth: MvpMonth | null;
  season: SeasonRace;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="MVP of the Month" href={`/mvp/${month.month.key}`}>
        <MonthStatus race={month} />
        {month.entries.length > 0 ? (
          <MvpList entries={month.entries} kind="month" limit={3} />
        ) : (
          <Empty>No games played yet.</Empty>
        )}
        <div className="space-y-1">
          <WinnerNote race={month} />
          {nextMonth && (
            <p className="text-sm text-ink-muted">
              {nextMonth.label} starts with round {nextMonth.firstRound}.
            </p>
          )}
        </div>
      </Card>

      <Card title="Season MVP" href="/mvp#season">
        <p className="text-sm text-ink-muted">
          Regular season,{" "}
          {season.roundsPlayed === 1 ? "1 round" : `${season.roundsPlayed} rounds`} played
        </p>
        {season.entries.length > 0 ? (
          <MvpList entries={season.entries} kind="season" limit={3} />
        ) : (
          <Empty>No games played yet.</Empty>
        )}
      </Card>
    </div>
  );
}

function Card({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-paper p-5 ring-1 ring-line">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-display text-2xl font-bold">{title}</h3>
        <Link
          href={href}
          className="text-sm font-semibold text-accent-ink hover:underline"
        >
          Top 10
        </Link>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-ink-muted">{children}</p>;
}
