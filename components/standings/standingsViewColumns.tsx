import type { ReactNode } from "react";

import {
  formatPct,
  formatRecord,
  formatStreak,
  type StandingRow,
  type WinLoss,
} from "@/lib/stats/standings";
import {
  formatGamesBehind,
  gamesBehind,
  shortMonthLabel,
  type StandingsViewData,
} from "@/lib/stats/standingsView";
import { BIG_MARGIN, CLOSE_MARGIN } from "@/lib/stats/teamView";

import type { StandingsColumn } from "./StandingsTable";

/** The views of the /standings "View" menu; "standard" is the official table. */
export type StandingsView = "standard" | "gb" | "calendar" | "margins" | "streaks";

export const STANDINGS_VIEWS: { value: StandingsView; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "gb", label: "Games behind" },
  { value: "calendar", label: "Calendar" },
  { value: "margins", label: "Margins" },
  { value: "streaks", label: "Streaks" },
];

const NONE = <span className="text-ink-faint">–</span>;

/** A short header on a phone, the full one from `lg`. */
const shortLong = (short: string, long: string): ReactNode => (
  <>
    <span className="lg:hidden">{short}</span>
    <span className="hidden lg:inline">{long}</span>
  </>
);

const record = (r: WinLoss | undefined): ReactNode =>
  r && r.wins + r.losses > 0 ? formatRecord(r) : NONE;

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** W-L, PCT, games behind the first row, point difference. */
function gamesBehindColumns(rows: StandingRow[]): StandingsColumn[] {
  const leader = rows[0];
  return [
    {
      header: "W-L",
      title: "Wins and losses",
      cell: (r) => formatRecord(r),
      className: "font-display text-base font-bold",
      groups: [],
      width: "max-lg:w-11",
    },
    {
      header: "PCT",
      title: "Winning percentage",
      cell: formatPct,
      groups: [],
      width: "max-lg:w-10",
    },
    {
      header: "GB",
      title:
        "Games behind the leader: (leader's wins − wins + losses − leader's losses) / 2",
      cell: (r) => (leader ? formatGamesBehind(gamesBehind(leader, r)) : NONE),
      className: "font-semibold",
      groups: [],
      width: "max-lg:w-8",
    },
    {
      header: "+/−",
      title: "Point difference (overtime not counted)",
      cell: (r) => {
        const diff = r.pointsFor - r.pointsAgainst;
        return (
          <span className={diff > 0 ? "text-win" : diff < 0 ? "text-loss" : ""}>
            {signed(diff)}
          </span>
        );
      },
      className: "font-semibold",
      groups: [],
      width: "max-lg:w-10",
    },
  ];
}

/** W-L in every month shown; best month green, worst red. */
function calendarColumns(data: StandingsViewData): StandingsColumn[] {
  return data.months.map((month) => ({
    header: shortMonthLabel(month),
    key: month,
    title: `Record in ${shortMonthLabel(month)}`,
    cell: (r) => {
      const club = data.calendar[r.team.code];
      const best = club?.best.includes(month);
      const worst = club?.worst.includes(month);
      return (
        <span
          className={best ? "font-bold text-win" : worst ? "font-bold text-loss" : ""}
        >
          {record(club?.months[month])}
        </span>
      );
    },
    cellTitle: (r) => {
      const club = data.calendar[r.team.code];
      if (club?.best.includes(month)) return "Best month";
      if (club?.worst.includes(month)) return "Worst month";
      return "";
    },
    groups: [],
    width: "max-lg:w-12 lg:w-16",
  }));
}

/** W-L by final margin: close, in between, big. */
function marginColumns(data: StandingsViewData): StandingsColumn[] {
  const margin = (key: "close" | "mid" | "big") => (r: StandingRow) =>
    record(data.margins[r.team.code]?.[key]);
  return [
    {
      header: `≤${CLOSE_MARGIN}`,
      title: `Decided by ${CLOSE_MARGIN} points or fewer (final score)`,
      cell: margin("close"),
      groups: [],
      width: "max-lg:w-12 lg:w-20",
    },
    {
      header: `${CLOSE_MARGIN + 1}–${BIG_MARGIN - 1}`,
      title: `Decided by ${CLOSE_MARGIN + 1} to ${BIG_MARGIN - 1} points (final score)`,
      cell: margin("mid"),
      groups: [],
      width: "max-lg:w-12 lg:w-20",
    },
    {
      header: `${BIG_MARGIN}+`,
      title: `Decided by ${BIG_MARGIN} points or more (final score)`,
      cell: margin("big"),
      groups: [],
      width: "max-lg:w-12 lg:w-20",
    },
  ];
}

/** Current run, longest runs, last 10. */
function streakColumns(data: StandingsViewData): StandingsColumn[] {
  const summary = (r: StandingRow) => data.streaks[r.team.code];
  return [
    {
      header: shortLong("STR", "Current"),
      key: "current",
      title: "Current streak: W3 = three wins in a row",
      cell: (r) => {
        const current = summary(r)?.current ?? null;
        return (
          <span
            className={
              current?.result === "W"
                ? "text-win"
                : current
                  ? "text-loss"
                  : "text-ink-faint"
            }
          >
            {formatStreak(current)}
          </span>
        );
      },
      className: "font-semibold",
      groups: [],
      width: "max-lg:w-10 lg:w-20",
    },
    {
      header: shortLong("LW", "Longest W"),
      key: "longest-w",
      title: "Longest run of wins",
      cell: (r) => summary(r)?.longestWins || NONE,
      groups: [],
      width: "max-lg:w-8 lg:w-24",
    },
    {
      header: shortLong("LL", "Longest L"),
      key: "longest-l",
      title: "Longest run of losses",
      cell: (r) => summary(r)?.longestLosses || NONE,
      groups: [],
      width: "max-lg:w-8 lg:w-24",
    },
    {
      header: shortLong("L10", "Last 10"),
      key: "last-10",
      title: "Record in the last 10 games",
      cell: (r) => record(summary(r)?.lastTen),
      groups: [],
      width: "max-lg:w-12 lg:w-20",
    },
  ];
}

/** Columns of a view; undefined for the standard table. */
export function viewColumns(
  view: StandingsView,
  rows: StandingRow[],
  data: StandingsViewData,
): StandingsColumn[] | undefined {
  switch (view) {
    case "gb":
      return gamesBehindColumns(rows);
    case "calendar":
      return calendarColumns(data);
    case "margins":
      return marginColumns(data);
    case "streaks":
      return streakColumns(data);
    default:
      return undefined;
  }
}
