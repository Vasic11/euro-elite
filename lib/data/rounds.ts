import "server-only";

import { dayKey } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { defaultDay, gameDays, gamesOfDay, parseDay } from "@/lib/stats/gameDays";
import {
  currentRound,
  findScheduleTeam,
  gamesOfRound,
  parseRound,
  roundLabel,
  roundNumbers,
  roundShortLabel,
} from "@/lib/stats/rounds";
import { teamGames } from "@/lib/stats/standings";

import { getHomeRounds } from "./home";
import { getSeason } from "./season";

/** One round as the games index shows it. */
export type RoundData = {
  round: number;
  label: string;
  games: ScheduledGame[];
};

/** A round option for the round picker. */
export type RoundOption = { round: number; label: string };

function roundData(schedule: ScheduledGame[], round: number): RoundData {
  const games = gamesOfRound(schedule, round);
  return { round, label: roundLabel(round, games[0]?.phase ?? "RS"), games };
}

/** Every round of the season with its short picker label, lowest first. */
export async function getRoundOptions(): Promise<RoundOption[]> {
  const { schedule } = await getSeason();
  return roundNumbers(schedule).map((round) => {
    const phase = schedule.find((g) => g.round === round)?.phase ?? "RS";
    return { round, label: roundShortLabel(round, phase) };
  });
}

/**
 * The round `/games` opens on, or null before the schedule exists. The home
 * page's rounds: the last completed one, or the round after it once that has
 * started (or when no round is complete yet).
 */
export async function getCurrentRound(): Promise<RoundData | null> {
  const [{ schedule }, { last, next }] = await Promise.all([
    getSeason(),
    getHomeRounds(),
  ]);
  const started = next?.games.some((g) => g.played) ?? false;
  const round = (started || !last ? next : last)?.round ?? currentRound(schedule);
  return round == null ? null : roundData(schedule, round);
}

/** One day of the by-date view. */
export type DayData = { day: string; games: ScheduledGame[] };

/** Every day with games, earliest first, for the day picker and prerendering. */
export async function getGameDays(): Promise<string[]> {
  return gameDays((await getSeason()).schedule);
}

/**
 * The day the by-date view opens on: the first game day from today (Belgrade,
 * when the page renders), otherwise the last one. Pages are static and
 * re-render after a sync that changed rows, so "today" is the day of that sync.
 */
export async function getDefaultDay(): Promise<string | null> {
  return defaultDay(await getGameDays(), dayKey(new Date()));
}

/** The day from a URL param, checked against the schedule, or null (404). */
export async function getDay(param: string): Promise<DayData | null> {
  const { schedule } = await getSeason();
  const day = parseDay(param, gameDays(schedule));
  return day == null ? null : { day, games: gamesOfDay(schedule, day) };
}

/**
 * The round from a URL param, checked against the season's schedule (already
 * cached), or null so the page can call `notFound()`. Nothing else is read.
 */
export async function getRound(param: string): Promise<RoundData | null> {
  const { schedule } = await getSeason();
  const round = parseRound(param, schedule);
  return round == null ? null : roundData(schedule, round);
}

/** The club from a URL param, checked against the schedule, with all its games by date. */
export async function getTeamSeason(
  param: string,
): Promise<{ team: TeamSummary; games: ScheduledGame[] } | null> {
  const { schedule } = await getSeason();
  const team = findScheduleTeam(param, schedule);
  if (!team) return null;
  const { results, upcoming } = teamGames(team.code, schedule);
  return { team, games: [...results.toReversed(), ...upcoming] };
}

/** Every club in the schedule by short name, for the team picker and prerendering. */
export async function getScheduleTeams(): Promise<TeamSummary[]> {
  const { schedule } = await getSeason();
  const byCode = new Map(
    schedule.flatMap((g) => [g.home, g.away]).map((t) => [t.code, t]),
  );
  return [...byCode.values()].toSorted((a, b) => a.shortName.localeCompare(b.shortName));
}
