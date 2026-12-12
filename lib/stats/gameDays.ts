/**
 * Game days of the season for the games-by-date pages: which days have games,
 * the games of one day, the day the index opens on, and checking URL params.
 * A day is a Belgrade calendar day as "yyyy-mm-dd" (`dayKey`). Pure functions,
 * no API, DB or React.
 */
import { dayKey } from "@/lib/euroleague/format";

import type { ScheduledGame } from "./aggregate";

/** Every day with at least one game, earliest first. */
export function gameDays(games: ScheduledGame[]): string[] {
  return [...new Set(games.map((g) => dayKey(g.date)))].toSorted();
}

/** Games of one day, by tip-off. */
export function gamesOfDay(games: ScheduledGame[], day: string): ScheduledGame[] {
  return games
    .filter((g) => dayKey(g.date) === day)
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

/**
 * Games split into days, in the order given (already sorted by date), for the
 * small day headers of a round.
 */
export function groupByDay(
  games: ScheduledGame[],
): { day: string; games: ScheduledGame[] }[] {
  const groups: { day: string; games: ScheduledGame[] }[] = [];
  for (const game of games) {
    const day = dayKey(game.date);
    const last = groups.at(-1);
    if (last?.day === day) last.games.push(game);
    else groups.push({ day, games: [game] });
  }
  return groups;
}

/**
 * The day the by-date view opens on: the first game day on or after `today`,
 * otherwise the last game day; null without games. Not "the first day with an
 * unplayed game": a postponed game keeps its old date and stays unplayed, so
 * that day would be stuck in the past forever.
 *
 * @param days game days, earliest first (`gameDays`)
 * @param today `dayKey` of now
 */
export function defaultDay(days: string[], today: string): string | null {
  return days.find((d) => d >= today) ?? days.at(-1) ?? null;
}

/** "2026-12-10" when it is a well-formed day with games, otherwise null. */
export function parseDay(param: string, days: string[]): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(param)) return null;
  return days.includes(param) ? param : null;
}
