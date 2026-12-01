import "server-only";

import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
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

/** The round `/games` opens on, or null before the schedule exists. */
export async function getCurrentRound(): Promise<RoundData | null> {
  const { schedule } = await getSeason();
  const round = currentRound(schedule);
  return round == null ? null : roundData(schedule, round);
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
