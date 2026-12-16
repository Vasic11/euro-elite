/**
 * Extra views of the standings (/standings "View" menu): games behind, record
 * by month, by final margin and streaks. Pure functions over the season
 * schedule, regular season only, optionally home or away games only.
 */
import { dayKey } from "@/lib/euroleague/format";

import type { ScheduledGame } from "./aggregate";
import { REGULAR_SEASON, type Streak, type Venue, type WinLoss } from "./standings";
import { BIG_MARGIN, CLOSE_MARGIN } from "./teamView";

/** Which games count: every game, or only the club's home (away) games. */
export type VenueFilter = "all" | Venue;

/** One played game from a club's side. */
type TeamResult = {
  /** "yyyy-mm" in Belgrade time. */
  month: string;
  won: boolean;
  /** Final score difference, overtime included (+ won by). */
  margin: number;
};

/** Played regular season games of every club in the schedule, oldest first. */
function teamResults(
  schedule: ScheduledGame[],
  venue: VenueFilter,
): Map<string, TeamResult[]> {
  const games = schedule.filter((g) => g.phase === REGULAR_SEASON);
  const results = new Map<string, TeamResult[]>();
  for (const g of games) {
    for (const team of [g.home, g.away]) {
      if (!results.has(team.code)) results.set(team.code, []);
    }
  }
  const played = games
    .filter((g) => g.played)
    .toSorted((a, b) => a.date.localeCompare(b.date));
  for (const g of played) {
    const month = dayKey(g.date).slice(0, 7);
    const diff = g.homeScore - g.awayScore;
    if (venue !== "away") {
      results.get(g.home.code)!.push({ month, won: diff > 0, margin: diff });
    }
    if (venue !== "home") {
      results.get(g.away.code)!.push({ month, won: diff < 0, margin: -diff });
    }
  }
  return results;
}

const record = (results: TeamResult[]): WinLoss => {
  const wins = results.filter((r) => r.won).length;
  return { wins, losses: results.length - wins };
};

// ---------------------------------------------------------------------------
// Games behind

/** Games behind the leader: ((leader W − W) + (L − leader L)) / 2, in half games. */
export function gamesBehind(leader: WinLoss, row: WinLoss): number {
  return (leader.wins - row.wins + (row.losses - leader.losses)) / 2;
}

/** "–" for the leader (and a club level with it), otherwise "3" or "3.5". */
export function formatGamesBehind(gb: number): string {
  return gb === 0 ? "–" : String(gb);
}

// ---------------------------------------------------------------------------
// Calendar

/**
 * Months of the regular season to show, "yyyy-mm": from the first month with
 * a game up to the month after the latest played game (never past the last
 * month with a game). Read from the schedule, not the clock, so the static
 * page never freezes a date.
 */
export function calendarMonths(schedule: ScheduledGame[]): string[] {
  const games = schedule.filter((g) => g.phase === REGULAR_SEASON);
  if (games.length === 0) return [];
  const months = [...new Set(games.map((g) => dayKey(g.date).slice(0, 7)))].sort();
  const playedMonths = games
    .filter((g) => g.played)
    .map((g) => dayKey(g.date).slice(0, 7));
  if (playedMonths.length === 0) return months.slice(0, 1);
  const latest = playedMonths.sort().at(-1)!;
  const last = months.indexOf(latest) + 1;
  return months.slice(0, Math.min(last + 1, months.length));
}

// Fixed three letters: en-GB Intl writes "Sept".
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "2026-12" → "Dec" (a column header). */
export function shortMonthLabel(key: string): string {
  return MONTHS[Number(key.slice(5, 7)) - 1];
}

/** Record of every club in each month it played ("yyyy-mm" → W-L). */
export function monthRecords(
  schedule: ScheduledGame[],
  venue: VenueFilter = "all",
): Record<string, Record<string, WinLoss>> {
  const out: Record<string, Record<string, WinLoss>> = {};
  for (const [code, results] of teamResults(schedule, venue)) {
    const months: Record<string, WinLoss> = {};
    for (const [month, games] of Map.groupBy(results, (r) => r.month)) {
      months[month] = record(games);
    }
    out[code] = months;
  }
  return out;
}

/** Fewest games in a month for it to be a club's best or worst. */
export const MIN_MONTH_GAMES = 3;

/**
 * A club's best and worst months: highest and lowest winning percentage among
 * months with at least `MIN_MONTH_GAMES` games. Tied months are all marked;
 * when best and worst are the same percentage nothing is marked.
 */
export function bestWorstMonths(months: Record<string, WinLoss>): {
  best: string[];
  worst: string[];
} {
  const pct = Object.entries(months)
    .filter(([, r]) => r.wins + r.losses >= MIN_MONTH_GAMES)
    .map(([month, r]) => ({ month, pct: r.wins / (r.wins + r.losses) }));
  if (pct.length === 0) return { best: [], worst: [] };
  const top = Math.max(...pct.map((p) => p.pct));
  const bottom = Math.min(...pct.map((p) => p.pct));
  if (top === bottom) return { best: [], worst: [] };
  return {
    best: pct.filter((p) => p.pct === top).map((p) => p.month),
    worst: pct.filter((p) => p.pct === bottom).map((p) => p.month),
  };
}

// ---------------------------------------------------------------------------
// Margins

export type MarginRecords = {
  /** Decided by `CLOSE_MARGIN` points or fewer. */
  close: WinLoss;
  /** Between the two. */
  mid: WinLoss;
  /** Decided by `BIG_MARGIN` points or more. */
  big: WinLoss;
};

/**
 * Record by final margin, overtime included (the same limits as the club
 * page splits, so the numbers match).
 */
export function marginRecords(
  schedule: ScheduledGame[],
  venue: VenueFilter = "all",
): Record<string, MarginRecords> {
  const out: Record<string, MarginRecords> = {};
  for (const [code, results] of teamResults(schedule, venue)) {
    const size = (r: TeamResult) => Math.abs(r.margin);
    out[code] = {
      close: record(results.filter((r) => size(r) <= CLOSE_MARGIN)),
      mid: record(results.filter((r) => size(r) > CLOSE_MARGIN && size(r) < BIG_MARGIN)),
      big: record(results.filter((r) => size(r) >= BIG_MARGIN)),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Streaks

export type StreakSummary = {
  /** The run of the latest results; null before the first game. */
  current: Streak | null;
  longestWins: number;
  longestLosses: number;
  lastTen: WinLoss;
};

/** Current run, longest runs of wins and losses and the last 10 of every club. */
export function streakSummary(
  schedule: ScheduledGame[],
  venue: VenueFilter = "all",
): Record<string, StreakSummary> {
  const out: Record<string, StreakSummary> = {};
  for (const [code, results] of teamResults(schedule, venue)) {
    let current = null as Streak | null;
    let longestWins = 0;
    let longestLosses = 0;
    for (const r of results) {
      const result = r.won ? "W" : "L";
      current =
        current?.result === result
          ? { result, count: current.count + 1 }
          : { result, count: 1 };
      if (result === "W") longestWins = Math.max(longestWins, current.count);
      else longestLosses = Math.max(longestLosses, current.count);
    }
    out[code] = {
      current,
      longestWins,
      longestLosses,
      lastTen: record(results.slice(-10)),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Everything one table needs, sent to the browser

export type StandingsViewData = {
  /** Columns of the Calendar view, "yyyy-mm". */
  months: string[];
  /** Per club: W-L by month and its best / worst months. */
  calendar: Record<
    string,
    { months: Record<string, WinLoss>; best: string[]; worst: string[] }
  >;
  margins: Record<string, MarginRecords>;
  streaks: Record<string, StreakSummary>;
};

/** The data of the extra views for one table (every game, home or away only). */
export function standingsViewData(
  schedule: ScheduledGame[],
  venue: VenueFilter,
): StandingsViewData {
  const calendar: StandingsViewData["calendar"] = {};
  for (const [code, months] of Object.entries(monthRecords(schedule, venue))) {
    calendar[code] = { months, ...bestWorstMonths(months) };
  }
  return {
    months: calendarMonths(schedule),
    calendar,
    margins: marginRecords(schedule, venue),
    streaks: streakSummary(schedule, venue),
  };
}
