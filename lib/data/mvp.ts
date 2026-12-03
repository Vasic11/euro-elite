import "server-only";

import { cache } from "react";

import { getMvpFromDb } from "@/lib/db/queries";
import type { TeamSummary } from "@/lib/euroleague/types";
import {
  type MonthLine,
  type MvpRow,
  monthTeamRecords,
  rankMonth,
  rankSeason,
} from "@/lib/stats/mvp";
import {
  MVP_MONTHS,
  type MvpMonth,
  currentMvpMonth,
  monthProgress,
} from "@/lib/stats/mvpMonths";
import { computeStandings } from "@/lib/stats/standings";

import { getPlayers } from "./players";
import { getSeason } from "./season";

/** One ranked player, ready to display. */
export type MvpEntry = MvpRow & {
  rank: number;
  name: string;
  imageUrl: string | null;
  /** His club in that month (or his current club for the season). */
  team: TeamSummary;
  /** Profile link, or null if he is no longer on a roster. */
  href: string | null;
  /** Table rank of his club, season race only. */
  teamRank: number | null;
  /** The league named him MVP of this month. */
  leagueWinner: boolean;
};

export type MonthRace = {
  month: MvpMonth;
  /** Rounds of the month with a played game / fully played / in the month. */
  progress: { started: number; complete: number; total: number };
  /** ISO date of the month's first game, for "starts on". */
  startsOn: string | null;
  entries: MvpEntry[];
  /** The league's winner, when announced, with our rank (null = not eligible). */
  winner: { name: string; rank: number | null; href: string | null } | null;
};

export type SeasonRace = {
  entries: MvpEntry[];
  /** Regular-season rounds with every game played. */
  roundsPlayed: number;
};

const getLines = cache(getMvpFromDb);

/** Names, photos and clubs from the season entry the page already read. */
const getPeople = cache(async () => {
  const [season, players] = await Promise.all([getSeason(), getPlayers()]);
  const people = new Map<string, { name: string; imageUrl: string | null }>();
  // Latest stint first wins: its photo is this season's newest one.
  const stints = season.roster
    .filter((e) => e.role === "J")
    .toSorted((a, b) => (b.startDate ?? 0) - (a.startDate ?? 0));
  for (const e of stints) {
    if (!people.has(e.personCode)) {
      people.set(e.personCode, { name: e.name, imageUrl: e.imageUrl });
    }
  }
  return {
    people,
    active: new Map(players.map((p) => [p.code, p])),
    clubs: new Map(season.clubs.map((c) => [c.code, c])),
  };
});

async function toEntries(
  rows: (MvpRow & { teamRank?: number })[],
  winnerCode: string | null,
): Promise<MvpEntry[]> {
  const { people, active, clubs } = await getPeople();
  return rows.flatMap((row, i) => {
    const person = people.get(row.personCode);
    const team = clubs.get(row.clubCode);
    if (!person || !team) return [];
    return [
      {
        ...row,
        rank: i + 1,
        name: person.name,
        imageUrl: person.imageUrl,
        team,
        href: active.has(row.personCode) ? `/players/${row.personCode}` : null,
        teamRank: row.teamRank ?? null,
        leagueWinner: row.personCode === winnerCode,
      },
    ];
  });
}

export async function getMonthRace(month: MvpMonth): Promise<MonthRace> {
  const [season, lines] = await Promise.all([getSeason(), getLines()]);
  const rows = rankMonth(
    lines.filter((l) => l.month === month.key),
    monthTeamRecords(season.schedule, month),
  );
  const winnerCode = month.winner?.personCode ?? null;
  const entries = await toEntries(rows, winnerCode);
  const won = entries.find((e) => e.leagueWinner);
  return {
    month,
    progress: monthProgress(month, season.schedule),
    startsOn:
      season.schedule
        .filter((g) => g.phase === "RS" && g.round === month.firstRound)
        .map((g) => g.date)
        .toSorted()[0] ?? null,
    entries,
    winner: month.winner
      ? {
          name: won?.name ?? month.winner.name,
          rank: won?.rank ?? null,
          href: won?.href ?? `/players/${month.winner.personCode}`,
        }
      : null,
  };
}

/** The month the race is about now (see `currentMvpMonth`). */
export async function getCurrentMonthRace(): Promise<MonthRace> {
  return getMonthRace(currentMvpMonth((await getSeason()).schedule));
}

/** The next month, when it has not started yet (for "December starts with round 15"). */
export async function getNextMonth(): Promise<MvpMonth | null> {
  const schedule = (await getSeason()).schedule;
  const current = currentMvpMonth(schedule);
  const next = MVP_MONTHS[MVP_MONTHS.indexOf(current) + 1];
  return next && monthProgress(next, schedule).started === 0 ? next : null;
}

/**
 * Season race from the same month lines (regular season only), so playoff
 * games never count. A player is listed with his current club; one who left
 * the league with the club he played most for.
 */
export async function getSeasonRace(): Promise<SeasonRace> {
  const [season, lines, { active }] = await Promise.all([
    getSeason(),
    getLines(),
    getPeople(),
  ]);
  const standings = computeStandings(season.schedule);
  const teams = new Map(
    standings.map((row, i) => [
      row.team.code,
      { games: row.played, wins: row.wins, rank: i + 1 },
    ]),
  );

  const byPerson = Map.groupBy(lines, (l) => l.personCode);
  const players = [...byPerson].map(([personCode, own]) => {
    const sum = (k: keyof Pick<MonthLine, "games" | "pir" | "points">) =>
      own.reduce((n, l) => n + l[k], 0);
    const games = sum("games");
    return {
      personCode,
      clubCode: active.get(personCode)?.team.code ?? mainClub(own),
      games,
      avgPir: sum("pir") / games,
      avgPoints: sum("points") / games,
    };
  });

  const rows = rankSeason(players, teams);
  const roundsPlayed = new Set(
    season.schedule.filter((g) => g.phase === "RS" && g.played).map((g) => g.round),
  ).size;
  return { entries: await toEntries(rows, null), roundsPlayed };
}

function mainClub(lines: MonthLine[]): string {
  const games = new Map<string, number>();
  for (const l of lines) games.set(l.clubCode, (games.get(l.clubCode) ?? 0) + l.games);
  return [...games].toSorted((a, b) => b[1] - a[1])[0][0];
}
