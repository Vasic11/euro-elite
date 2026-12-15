/**
 * The Players table: every player's whole season (all his clubs summed, so a
 * mid-season transfer is one row), per game, as totals or per 36 minutes.
 * Built from the season entry's per-(player, club) totals; no API, DB or React.
 */
import { shootingPct, STAT_KEYS, type StatRow, type StatValues } from "./boxScore";
import { per36 } from "./playerView";
import type { DetailedClubTotals } from "./teamView";

export type PlayerTableMode = "averages" | "totals" | "per36";

export const PLAYER_TABLE_MODES: { value: PlayerTableMode; label: string }[] = [
  { value: "averages", label: "Per game" },
  { value: "totals", label: "Totals" },
  { value: "per36", label: "Per 36" },
];

/** One player's season totals over every club he played for. */
export type PlayerSeason = { games: number; starts: number; values: StatValues };

/** Sums the (player, club) rows of each player; games he did not get on the court count for nothing. */
export function playerSeasons(totals: DetailedClubTotals[]): Map<string, PlayerSeason> {
  const seasons = new Map<string, PlayerSeason>();
  for (const t of totals) {
    if (t.games === 0) continue;
    let s = seasons.get(t.playerCode);
    if (!s) {
      s = {
        games: 0,
        starts: 0,
        values: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as StatValues,
      };
      seasons.set(t.playerCode, s);
    }
    s.games += t.games;
    s.starts += t.starts;
    for (const k of STAT_KEYS) s.values[k] += t[k];
  }
  return seasons;
}

/**
 * A season as a flat list of numbers (games, starts, then `STAT_KEYS`): the
 * page sends ~300 of these to the browser, and keys repeated 300 times would
 * more than double the payload.
 */
export function packSeason(s: PlayerSeason): number[] {
  return [s.games, s.starts, ...STAT_KEYS.map((k) => s.values[k])];
}

export function unpackSeason(packed: readonly number[]): PlayerSeason {
  return {
    games: packed[0],
    starts: packed[1],
    values: Object.fromEntries(STAT_KEYS.map((k, i) => [k, packed[i + 2]])) as StatValues,
  };
}

/** The season as a table row in one mode; percentages always from the summed makes and attempts. */
export function seasonStatRow(s: PlayerSeason, mode: PlayerTableMode): StatRow {
  const base = {
    games: s.games,
    starts: s.starts,
    twoPct: shootingPct(s.values.twoMade, s.values.twoAttempted),
    threePct: shootingPct(s.values.threeMade, s.values.threeAttempted),
    ftPct: shootingPct(s.values.ftMade, s.values.ftAttempted),
  };
  if (mode === "totals") return { ...base, mode: "totals", values: s.values };
  const averages: StatRow = {
    ...base,
    mode: "averages",
    values: Object.fromEntries(
      STAT_KEYS.map((k) => [k, s.values[k] / s.games]),
    ) as StatValues,
  };
  return mode === "per36" ? per36(averages) : averages;
}

/** "Min. games" filter: the choices, "half" being half the games of the most active player. */
export type MinGames = "any" | "5" | "10" | "half";

export const MIN_GAMES_OPTIONS: { value: MinGames; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "5", label: "5+" },
  { value: "10", label: "10+" },
  { value: "half", label: "Half" },
];

/** The smallest number of games a player needs to pass the filter. */
export function minGamesThreshold(choice: MinGames, maxGames: number): number {
  if (choice === "any") return 0;
  if (choice === "half") return Math.ceil(maxGames / 2);
  return Number(choice);
}
