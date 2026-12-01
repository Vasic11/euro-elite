/**
 * Season numbers of every club, per game, and where each club ranks in the
 * league. Built only from the cached season data (schedule, per-player totals,
 * squads), so the game preview needs no query of its own.
 * Pure functions, no API, DB or React.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type { PlayerClubTotals, ScheduledGame, TeamSquad } from "./aggregate";
import { shootingPct } from "./boxScore";

export type TeamStatKey =
  | "points"
  | "pointsAllowed"
  | "rebounds"
  | "assists"
  | "steals"
  | "blocks"
  | "turnovers"
  | "pir"
  | "fgPct"
  | "threePct"
  | "ftPct";

export type TeamStatDef = {
  key: TeamStatKey;
  label: string;
  /** Shown with a "%" and one decimal. */
  percent?: boolean;
  /** Fewer is better (points allowed, turnovers): rank 1 is the lowest. */
  lowerIsBetter?: boolean;
};

/** The rows of the season comparison, in display order. */
export const TEAM_STATS: TeamStatDef[] = [
  { key: "points", label: "Points" },
  { key: "pointsAllowed", label: "Points allowed", lowerIsBetter: true },
  { key: "rebounds", label: "Rebounds" },
  { key: "assists", label: "Assists" },
  { key: "steals", label: "Steals" },
  { key: "blocks", label: "Blocks" },
  { key: "turnovers", label: "Turnovers", lowerIsBetter: true },
  { key: "pir", label: "PIR" },
  { key: "fgPct", label: "Field goal %", percent: true },
  { key: "threePct", label: "3-point %", percent: true },
  { key: "ftPct", label: "Free throw %", percent: true },
];

/** One club's season, per game; null where there is nothing to divide by yet. */
export type TeamSeasonStats = {
  team: TeamSummary;
  /** Played games in the schedule (points for and against come from these). */
  games: number;
  values: Record<TeamStatKey, number | null>;
};

const BOX_SUMS = [
  "points",
  "rebounds",
  "assists",
  "steals",
  "blocks",
  "turnovers",
  "pir",
  "twoMade",
  "twoAttempted",
  "threeMade",
  "threeAttempted",
  "ftMade",
  "ftAttempted",
] as const satisfies readonly (keyof PlayerClubTotals)[];

type BoxSums = Record<(typeof BOX_SUMS)[number], number>;

/**
 * Per-game numbers of every club. Points for and against come from the
 * schedule's final scores (every played game); the box score columns are the
 * players' totals summed per club and divided by the club's games that have a
 * box score (`squads`), so a game whose box score is missing does not drag the
 * averages down. Percentages come from summed makes and attempts.
 */
export function teamSeasonStats(
  clubs: TeamSummary[],
  schedule: ScheduledGame[],
  totals: PlayerClubTotals[],
  squads: TeamSquad[],
): TeamSeasonStats[] {
  const boxGames = new Map(squads.map((s) => [s.teamCode, s.gameDates.length]));
  const sums = new Map<string, BoxSums>();
  for (const t of totals) {
    const s =
      sums.get(t.teamCode) ??
      (Object.fromEntries(BOX_SUMS.map((k) => [k, 0])) as BoxSums);
    for (const k of BOX_SUMS) s[k] += t[k];
    sums.set(t.teamCode, s);
  }

  return clubs.map((team) => {
    let games = 0;
    let pointsFor = 0;
    let pointsAgainst = 0;
    for (const g of schedule) {
      if (!g.played) continue;
      const isHome = g.home.code === team.code;
      if (!isHome && g.away.code !== team.code) continue;
      games++;
      pointsFor += isHome ? g.homeScore : g.awayScore;
      pointsAgainst += isHome ? g.awayScore : g.homeScore;
    }

    const boxed = boxGames.get(team.code) ?? 0;
    const s = sums.get(team.code);
    const perGame = (k: keyof BoxSums) => (s && boxed > 0 ? s[k] / boxed : null);
    const pct = (made: number, attempted: number) =>
      s && boxed > 0 ? shootingPct(made, attempted) : null;

    return {
      team,
      games,
      values: {
        points: games > 0 ? pointsFor / games : null,
        pointsAllowed: games > 0 ? pointsAgainst / games : null,
        rebounds: perGame("rebounds"),
        assists: perGame("assists"),
        steals: perGame("steals"),
        blocks: perGame("blocks"),
        turnovers: perGame("turnovers"),
        pir: perGame("pir"),
        fgPct: s ? pct(s.twoMade + s.threeMade, s.twoAttempted + s.threeAttempted) : null,
        threePct: s ? pct(s.threeMade, s.threeAttempted) : null,
        ftPct: s ? pct(s.ftMade, s.ftAttempted) : null,
      },
    };
  });
}

/**
 * League rank of every club in one stat (1 = best), clubs without a value
 * left out. Equal values share a place and the next one skips (1, 2, 2, 4),
 * as standings do. Values are compared at display precision (one decimal), so
 * two clubs that look the same also rank the same.
 */
export function leagueRanks(
  stats: TeamSeasonStats[],
  def: Pick<TeamStatDef, "key" | "lowerIsBetter">,
): Map<string, number> {
  const round = (v: number) => Math.round(v * 10) / 10;
  const valued = stats
    .filter((s) => s.values[def.key] != null)
    .map((s) => ({ code: s.team.code, value: round(s.values[def.key]!) }));
  const sorted = valued.toSorted((a, b) =>
    def.lowerIsBetter ? a.value - b.value : b.value - a.value,
  );
  const ranks = new Map<string, number>();
  sorted.forEach((entry, i) => {
    const prev = sorted[i - 1];
    ranks.set(
      entry.code,
      prev && prev.value === entry.value ? ranks.get(prev.code)! : i + 1,
    );
  });
  return ranks;
}
