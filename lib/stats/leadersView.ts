/**
 * The Leaders page: top 10 in each category, per game or as season totals.
 * Works on `PlayerSeason` (all clubs summed). Pure.
 */
import { formatMinutes, shootingPct, type StatValues } from "./boxScore";
import { minGamesFor } from "./leaders";
import type { PlayerSeason } from "./playersTableView";

export type LeaderMode = "averages" | "totals";

type CountKey = keyof Pick<
  StatValues,
  | "pir"
  | "points"
  | "rebounds"
  | "offRebounds"
  | "defRebounds"
  | "assists"
  | "steals"
  | "blocks"
  | "seconds"
>;

export type LeaderCategoryDef = {
  id: string;
  /** Chip label. */
  short: string;
  label: string;
  /** The Players table column it opens ("All players by PTS"). */
  column: string;
} & (
  | { kind: "count"; stat: CountKey }
  | {
      kind: "pct";
      made: keyof StatValues;
      attempted: keyof StatValues;
      /** Attempts needed, per game of the most active player. */
      perGame: number;
      /** "3FG" in "Min. 21 3FG attempts". */
      attemptsLabel: string;
    }
);

export const LEADER_BOARD_CATEGORIES: LeaderCategoryDef[] = [
  { id: "pir", short: "PIR", label: "PIR", column: "pir", kind: "count", stat: "pir" },
  {
    id: "pts",
    short: "PTS",
    label: "Points",
    column: "pts",
    kind: "count",
    stat: "points",
  },
  {
    id: "reb",
    short: "REB",
    label: "Rebounds",
    column: "tr",
    kind: "count",
    stat: "rebounds",
  },
  {
    id: "ast",
    short: "AST",
    label: "Assists",
    column: "ast",
    kind: "count",
    stat: "assists",
  },
  {
    id: "stl",
    short: "STL",
    label: "Steals",
    column: "stl",
    kind: "count",
    stat: "steals",
  },
  {
    id: "blk",
    short: "BLK",
    label: "Blocks",
    column: "fv",
    kind: "count",
    stat: "blocks",
  },
  {
    id: "oreb",
    short: "OREB",
    label: "Offensive rebounds",
    column: "or",
    kind: "count",
    stat: "offRebounds",
  },
  {
    id: "dreb",
    short: "DREB",
    label: "Defensive rebounds",
    column: "dr",
    kind: "count",
    stat: "defRebounds",
  },
  {
    id: "min",
    short: "MIN",
    label: "Minutes",
    column: "min",
    kind: "count",
    stat: "seconds",
  },
  {
    id: "2p",
    short: "2FG%",
    label: "Two-point percentage",
    column: "2p",
    kind: "pct",
    made: "twoMade",
    attempted: "twoAttempted",
    perGame: 3,
    attemptsLabel: "2FG",
  },
  {
    id: "3p",
    short: "3FG%",
    label: "Three-point percentage",
    column: "3p",
    kind: "pct",
    made: "threeMade",
    attempted: "threeAttempted",
    perGame: 1.5,
    attemptsLabel: "3FG",
  },
  {
    id: "fp",
    short: "FT%",
    label: "Free throw percentage",
    column: "fp",
    kind: "pct",
    made: "ftMade",
    attempted: "ftAttempted",
    perGame: 1.5,
    attemptsLabel: "FT",
  },
];

export type LeaderEntry<P> = {
  player: P;
  value: number;
  games: number;
  /** Percentages only: season totals behind the value. */
  shots?: { made: number; attempted: number };
};

export type LeaderBoard<P> = {
  entries: LeaderEntry<P>[];
  /** Who qualifies, in words ("Min. 8 games"), or null when everyone does. */
  rule: string | null;
};

/**
 * The top `count` of one category. Who qualifies:
 * - per game: at least half the games of the most active player (`minGamesFor`,
 *   the same rule as the home page's leaders and the player profile's ranks);
 * - totals: everyone who played;
 * - percentages (either mode): the same games, plus attempts of at least
 *   `perGame` × the most active player's games (3FG% and FT% 1.5, 2FG% 3), so
 *   2 of 2 is not the league's best shooter.
 * Ties go to more games, then to the order of `players`.
 */
export function leaderBoard<P>(
  players: readonly { player: P; season: PlayerSeason }[],
  category: LeaderCategoryDef,
  mode: LeaderMode,
  count = 10,
): LeaderBoard<P> {
  const maxGames = Math.max(0, ...players.map((p) => p.season.games));
  const minGames =
    mode === "averages" || category.kind === "pct" ? minGamesFor(maxGames) : 1;
  const minAttempts =
    category.kind === "pct" ? Math.ceil(category.perGame * maxGames) : 0;

  const entries = players
    .filter(({ season }) => season.games >= Math.max(1, minGames))
    .flatMap(({ player, season }): LeaderEntry<P>[] => {
      if (category.kind === "pct") {
        const att = season.values[category.attempted];
        if (att < minAttempts) return [];
        const made = season.values[category.made];
        const pct = shootingPct(made, att);
        return pct == null
          ? []
          : [
              {
                player,
                value: pct,
                games: season.games,
                shots: { made, attempted: att },
              },
            ];
      }
      const total = season.values[category.stat];
      const value = mode === "totals" ? total : total / season.games;
      return [{ player, value, games: season.games }];
    })
    .toSorted((a, b) => b.value - a.value || b.games - a.games)
    .slice(0, count);

  const parts = [
    minGames > 1 ? `${minGames} games` : null,
    minAttempts > 0
      ? `${minAttempts} ${category.kind === "pct" ? category.attemptsLabel : ""} attempts`
      : null,
  ].filter((p): p is string => p != null);
  return { entries, rule: parts.length > 0 ? `Min. ${parts.join(", ")}` : null };
}

/** A leader's value as shown: "45.2%", "28:14" (minutes), "17.3" per game, "242" in totals. */
export function formatLeaderValue(
  category: LeaderCategoryDef,
  mode: LeaderMode,
  value: number,
): string {
  if (category.kind === "pct") return `${value.toFixed(1)}%`;
  if (category.stat === "seconds") return formatMinutes(value);
  return mode === "totals" ? String(Math.round(value)) : value.toFixed(1);
}

/**
 * Made–attempted next to a percentage, which is the same in both modes:
 * per game "2.8–7.0" (averages), totals "45–112".
 */
export function formatShotSplit(
  shots: { made: number; attempted: number },
  games: number,
  mode: LeaderMode,
): string {
  if (mode === "totals") return `${shots.made}–${shots.attempted}`;
  const avg = (n: number) => (games > 0 ? n / games : 0).toFixed(1);
  return `${avg(shots.made)}–${avg(shots.attempted)}`;
}
