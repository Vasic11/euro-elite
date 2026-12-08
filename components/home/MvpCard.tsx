import { MvpList } from "@/components/mvp/MvpList";
import { MonthStatus, WinnerNote } from "@/components/mvp/RaceNotes";
import type { MonthRace, SeasonRace } from "@/lib/data/mvp";
import type { MvpMonth } from "@/lib/stats/mvpMonths";

import { PanelSwitch } from "./PanelSwitch";

/**
 * MVP race on the home page: this month (shown first) or the season, top 5
 * each by our index. Both panels are rendered here; the switch only shows one.
 */
export function MvpCard({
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
    <div className="rounded-lg bg-paper p-4 ring-1 ring-line sm:p-5">
      <PanelSwitch
        label="MVP race"
        panels={[
          {
            id: "month",
            label: "Month",
            link: { href: `/mvp/${month.month.key}`, label: "Full race" },
            panel: (
              <div className="space-y-3">
                <MonthStatus race={month} />
                {month.entries.length > 0 ? (
                  <MvpList entries={month.entries} kind="month" limit={5} />
                ) : (
                  <Empty>No games played yet.</Empty>
                )}
                <WinnerNote race={month} />
                {nextMonth && (
                  <p className="text-sm text-ink-muted">
                    {nextMonth.label} starts with round {nextMonth.firstRound}.
                  </p>
                )}
              </div>
            ),
          },
          {
            id: "season",
            label: "Season",
            link: { href: "/mvp#season", label: "Full race" },
            panel: (
              <div className="space-y-3">
                <p className="text-sm text-ink-muted">
                  Regular season,{" "}
                  {season.roundsPlayed === 1
                    ? "1 round"
                    : `${season.roundsPlayed} rounds`}{" "}
                  played
                </p>
                {season.entries.length > 0 ? (
                  <MvpList entries={season.entries} kind="season" limit={5} />
                ) : (
                  <Empty>No games played yet.</Empty>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-ink-muted">{children}</p>;
}
