/**
 * Our MVP index: a ranking, never a probability (the league picks the MVP of
 * the Month and the season MVP is a vote). Weights were checked against the
 * league's real winners (docs/HISTORY.md, "MVP race").
 */
import type { MvpMonth } from "./mvpMonths";

/** Share of his club's games a player needs: 70 % in a month, 50 % in the season. */
export const MONTH_MIN_SHARE = 0.7;
export const SEASON_MIN_SHARE = 0.5;
/** Team factor of the month index: 0.8 for a winless month, 1.0 for a perfect one. */
export const MONTH_TEAM_BASE = 0.8;
/** Each place down the table costs 1.5 % of the season index (20th → ×0.715). */
export const SEASON_RANK_STEP = 0.015;

/** Games needed out of `teamGames` (at least 1). */
export function minGames(teamGames: number, share: number): number {
  return Math.max(1, Math.ceil(share * teamGames - 1e-9));
}

export function isEligible(games: number, teamGames: number, share: number): boolean {
  return teamGames > 0 && games >= minGames(teamGames, share);
}

/** avg PIR × (0.8 + 0.2 × team win share in the month). */
export function monthIndex(avgPir: number, teamWins: number, teamGames: number): number {
  const winShare = teamGames > 0 ? teamWins / teamGames : 0;
  return avgPir * (MONTH_TEAM_BASE + (1 - MONTH_TEAM_BASE) * winShare);
}

/** avg PIR × √(share of club games played) × (1 − 0.015 × (table rank − 1)). */
export function seasonIndex(
  avgPir: number,
  games: number,
  teamGames: number,
  rank: number,
): number {
  const availability = teamGames > 0 ? Math.sqrt(Math.min(1, games / teamGames)) : 0;
  return avgPir * availability * (1 - SEASON_RANK_STEP * (rank - 1));
}

/** One player's games for one club in one month, summed in SQL. */
export type MonthLine = {
  personCode: string;
  clubCode: string;
  month: string;
  /** Games with seconds > 0. */
  games: number;
  pir: number;
  points: number;
};

export type TeamRecord = { games: number; wins: number };

export type MvpRow = {
  personCode: string;
  clubCode: string;
  games: number;
  teamGames: number;
  teamWins: number;
  avgPir: number;
  avgPoints: number;
  totalPir: number;
  index: number;
};

type Game = {
  round: number;
  phase: string;
  played: boolean;
  home: { code: string };
  away: { code: string };
  homeScore: number;
  awayScore: number;
};

/** Each club's played regular-season games and wins in the rounds of a month. */
export function monthTeamRecords(
  schedule: Game[],
  month: MvpMonth,
): Map<string, TeamRecord> {
  const records = new Map<string, TeamRecord>();
  const add = (code: string, won: boolean) => {
    const r = records.get(code) ?? { games: 0, wins: 0 };
    records.set(code, { games: r.games + 1, wins: r.wins + (won ? 1 : 0) });
  };
  for (const g of schedule) {
    if (g.phase !== "RS" || !g.played) continue;
    if (g.round < month.firstRound || g.round > month.lastRound) continue;
    add(g.home.code, g.homeScore > g.awayScore);
    add(g.away.code, g.awayScore > g.homeScore);
  }
  return records;
}

/** Same index → more points per game → more total PIR → code (stable order). */
export function compareMvp(a: MvpRow, b: MvpRow): number {
  const eps = 1e-9;
  if (Math.abs(a.index - b.index) > eps) return b.index - a.index;
  if (Math.abs(a.avgPoints - b.avgPoints) > eps) return b.avgPoints - a.avgPoints;
  if (a.totalPir !== b.totalPir) return b.totalPir - a.totalPir;
  return a.personCode.localeCompare(b.personCode);
}

/**
 * Eligible players of one month, best first. A player who changed clubs
 * within the month counts only for the club he played most games for.
 */
export function rankMonth(
  lines: MonthLine[],
  records: Map<string, TeamRecord>,
): MvpRow[] {
  const main = new Map<string, MonthLine>();
  for (const line of lines) {
    const current = main.get(line.personCode);
    if (!current || line.games > current.games) main.set(line.personCode, line);
  }

  const rows: MvpRow[] = [];
  for (const line of main.values()) {
    const record = records.get(line.clubCode);
    if (!record || line.games === 0) continue;
    if (!isEligible(line.games, record.games, MONTH_MIN_SHARE)) continue;
    const avgPir = line.pir / line.games;
    rows.push({
      personCode: line.personCode,
      clubCode: line.clubCode,
      games: line.games,
      teamGames: record.games,
      teamWins: record.wins,
      avgPir,
      avgPoints: line.points / line.games,
      totalPir: line.pir,
      index: monthIndex(avgPir, record.wins, record.games),
    });
  }
  return rows.toSorted(compareMvp);
}

export type SeasonInput = {
  personCode: string;
  clubCode: string;
  games: number;
  avgPir: number;
  avgPoints: number;
};

export type SeasonMvpRow = MvpRow & { teamRank: number };

/** Eligible players of the season, best first. `teams`: played games, wins and table rank per club. */
export function rankSeason(
  players: SeasonInput[],
  teams: Map<string, TeamRecord & { rank: number }>,
): SeasonMvpRow[] {
  const rows: SeasonMvpRow[] = [];
  for (const p of players) {
    const team = teams.get(p.clubCode);
    if (!team || p.games === 0) continue;
    if (!isEligible(p.games, team.games, SEASON_MIN_SHARE)) continue;
    rows.push({
      personCode: p.personCode,
      clubCode: p.clubCode,
      games: p.games,
      teamGames: team.games,
      teamWins: team.wins,
      teamRank: team.rank,
      avgPir: p.avgPir,
      avgPoints: p.avgPoints,
      totalPir: Math.round(p.avgPir * p.games),
      index: seasonIndex(p.avgPir, p.games, team.games, team.rank),
    });
  }
  return rows.toSorted(compareMvp);
}
