/**
 * Rounds of the season for the games index: which round is current, the
 * games of one round, labels, and checking URL params against the schedule.
 * Pure functions, no API, DB or React.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";

/** Every round in the schedule, lowest first. */
export function roundNumbers(games: ScheduledGame[]): number[] {
  return [...new Set(games.map((g) => g.round))].toSorted((a, b) => a - b);
}

/**
 * The round the games index opens on: the lowest round with a game not yet
 * played (in progress or next). A postponed game keeps its round current
 * until it is played, as on the official site. Once every game is played, the
 * last round; null for an empty schedule.
 */
export function currentRound(games: ScheduledGame[]): number | null {
  const upcoming = games.filter((g) => !g.played);
  if (upcoming.length > 0) return Math.min(...upcoming.map((g) => g.round));
  return games.length > 0 ? Math.max(...games.map((g) => g.round)) : null;
}

/** Games of one round, by date. */
export function gamesOfRound(games: ScheduledGame[], round: number): ScheduledGame[] {
  return games
    .filter((g) => g.round === round)
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

const PHASE_NAMES: Record<string, string> = {
  PI: "Play-in",
  PO: "Playoffs",
  FF: "Final Four",
};

/** "Round 12" in the regular season, "Playoffs, round 35" after it. */
export function roundLabel(round: number, phase: string): string {
  const name = PHASE_NAMES[phase];
  return name ? `${name}, round ${round}` : `Round ${round}`;
}

/** Short form for the round picker ("Round: 12", "Round: 35, Playoffs"). */
export function roundShortLabel(round: number, phase: string): string {
  const name = PHASE_NAMES[phase];
  return name ? `${round}, ${name}` : String(round);
}

/**
 * "12" -> 12 when it is a plain positive integer and a round in the schedule,
 * otherwise null. The schedule (not the build) decides, so a round the league
 * adds later (play-in, playoffs) is valid without a new deploy.
 */
export function parseRound(param: string, games: ScheduledGame[]): number | null {
  if (!/^[1-9]\d{0,2}$/.test(param)) return null;
  const round = Number(param);
  return games.some((g) => g.round === round) ? round : null;
}

/** The club with this lowercase code in the schedule, or null. */
export function findScheduleTeam(
  param: string,
  games: ScheduledGame[],
): TeamSummary | null {
  if (!/^[a-z]{2,5}$/.test(param)) return null;
  for (const g of games) {
    for (const team of [g.home, g.away]) {
      if (team.code.toLowerCase() === param) return team;
    }
  }
  return null;
}
