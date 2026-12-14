/**
 * Display helpers of the player page: league ranks from the season totals,
 * per-36 numbers, splits, and the game log's filters, summary and month
 * groups. They only rearrange numbers that `aggregate.ts` and `boxScore.ts`
 * already compute. Pure functions, no API, DB or React.
 */
import { dayKey } from "@/lib/euroleague/format";

import type { PlayerClubTotals } from "./aggregate";
import { type PlayerGameLine, type StatRow, STAT_KEYS, statRow } from "./boxScore";
import { minGamesFor } from "./leaders";

/** Ranks are shown only this high up the league. */
export const RANK_LIMIT = 30;

export type RankKey =
  | "pir"
  | "points"
  | "rebounds"
  | "assists"
  | "minutes"
  | "steals"
  | "blocks"
  | "twoPct"
  | "threePct"
  | "ftPct"
  | "fgPct";

/** A place in the league and how many players qualify for that category. */
export type LeagueRank = { rank: number; of: number };

export type SeasonRanks = Partial<Record<RankKey, LeagueRank>>;

type Sums = {
  games: number;
  seconds: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  pir: number;
  twoMade: number;
  twoAttempted: number;
  threeMade: number;
  threeAttempted: number;
  ftMade: number;
  ftAttempted: number;
};

const SUMMED = [
  "games",
  "seconds",
  "points",
  "rebounds",
  "assists",
  "steals",
  "blocks",
  "pir",
  "twoMade",
  "twoAttempted",
  "threeMade",
  "threeAttempted",
  "ftMade",
  "ftAttempted",
] as const satisfies readonly (keyof Sums & keyof PlayerClubTotals)[];

/**
 * `attempts` and `minPerGame`: a percentage ranks only with this many attempts
 * per game, so 2 of 2 is not the best shooter of the league.
 */
type RankStat = {
  value: (s: Sums) => number;
  attempts?: (s: Sums) => number;
  minPerGame?: number;
};

const per = (key: keyof Sums) => (s: Sums) => s[key] / s.games;
const pct = (made: number, attempted: number) => (made / attempted) * 100;

const RANK_STATS: Record<RankKey, RankStat> = {
  pir: { value: per("pir") },
  points: { value: per("points") },
  rebounds: { value: per("rebounds") },
  assists: { value: per("assists") },
  minutes: { value: per("seconds") },
  steals: { value: per("steals") },
  blocks: { value: per("blocks") },
  twoPct: {
    value: (s) => pct(s.twoMade, s.twoAttempted),
    attempts: (s) => s.twoAttempted,
    minPerGame: 2,
  },
  threePct: {
    value: (s) => pct(s.threeMade, s.threeAttempted),
    attempts: (s) => s.threeAttempted,
    minPerGame: 1,
  },
  ftPct: {
    value: (s) => pct(s.ftMade, s.ftAttempted),
    attempts: (s) => s.ftAttempted,
    minPerGame: 1,
  },
  fgPct: {
    value: (s) => pct(s.twoMade + s.threeMade, s.twoAttempted + s.threeAttempted),
    attempts: (s) => s.twoAttempted + s.threeAttempted,
    minPerGame: 2,
  },
};

/**
 * The player's place in the league per game in each category, and out of how
 * many qualified players ("#47 / 180"). Same minimum of games as the leaders
 * lists (`minGamesFor`); a percentage also needs a minimum of attempts per
 * game, and `of` counts only the players who meet it. Ties share a place
 * (1, 2, 2, 4). The clubs of a transferred player add up. Nothing for a
 * category he does not qualify for.
 */
export function seasonRanks(totals: PlayerClubTotals[], playerCode: string): SeasonRanks {
  const byPlayer = new Map<string, Sums>();
  for (const t of totals) {
    const sums =
      byPlayer.get(t.playerCode) ??
      (Object.fromEntries(SUMMED.map((k) => [k, 0])) as Sums);
    for (const k of SUMMED) sums[k] += t[k];
    byPlayer.set(t.playerCode, sums);
  }

  const me = byPlayer.get(playerCode);
  const maxGames = Math.max(0, ...[...byPlayer.values()].map((s) => s.games));
  const minGames = minGamesFor(maxGames);
  if (!me || me.games === 0 || me.games < minGames) return {};

  const qualified = [...byPlayer.values()].filter((s) => s.games >= minGames);
  const ranks: SeasonRanks = {};
  for (const key of Object.keys(RANK_STATS) as RankKey[]) {
    const stat = RANK_STATS[key];
    const eligible = (s: Sums) =>
      !stat.attempts ||
      (stat.attempts(s) > 0 && stat.attempts(s) >= (stat.minPerGame ?? 0) * s.games);
    if (!eligible(me)) continue;
    const mine = stat.value(me);
    const field = qualified.filter(eligible);
    ranks[key] = {
      rank: 1 + field.filter((s) => stat.value(s) > mine).length,
      of: field.length,
    };
  }
  return ranks;
}

/** Only the places in the top `limit` (the Overview's marks). */
export function topRanks(ranks: SeasonRanks, limit = RANK_LIMIT): SeasonRanks {
  return Object.fromEntries(
    Object.entries(ranks).filter(([, r]) => r.rank <= limit),
  ) as SeasonRanks;
}

/**
 * The same row scaled to 36 minutes on the court. Percentages, games and
 * starts stay; shown with one decimal like averages. A row without minutes
 * stays as it is.
 */
export function per36(row: StatRow): StatRow {
  const seconds = row.values.seconds;
  if (seconds <= 0) return row;
  const factor = (36 * 60) / seconds;
  const values = Object.fromEntries(
    STAT_KEYS.map((k) => [k, k === "seconds" ? 36 * 60 : row.values[k] * factor]),
  ) as StatRow["values"];
  return { ...row, mode: "averages", values };
}

/** Games he got on the court (0-second games are squad-only). */
export function playedGames(games: PlayerGameLine[]): PlayerGameLine[] {
  return games.filter((g) => g.line.seconds > 0);
}

export type Split = { key: string; label: string; row: StatRow };

export type PlayerSplits = {
  /** Home, Away (only the ones he played). */
  venue: Split[];
  /** Wins, Losses. */
  result: Split[];
  /** Starter, Bench. */
  role: Split[];
  /** vs top 6, vs others (by the current table); empty without a table. */
  opponent: Split[];
  /** One per month he played, oldest first. */
  months: Split[];
};

/** Clubs that count as "top" in the opponent split. */
export const TOP_CLUBS = 6;

function split(key: string, label: string, games: PlayerGameLine[]): Split[] {
  const row = statRow(
    games.map((g) => g.line),
    "averages",
  );
  return row ? [{ key, label, row }] : [];
}

/** "2026-12" (Belgrade) of a game. */
const monthKey = (iso: string) => dayKey(iso).slice(0, 7);

const monthFormat = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12" -> "December 2026". */
export function monthLabel(key: string): string {
  return monthFormat.format(new Date(`${key}-15T12:00:00Z`));
}

/** Two splits of the same games by a yes/no question; an empty side is left out. */
function pair(
  played: PlayerGameLine[],
  test: (g: PlayerGameLine) => boolean,
  yes: [key: string, label: string],
  no: [key: string, label: string],
): Split[] {
  return [
    ...split(...yes, played.filter(test)),
    ...split(
      ...no,
      played.filter((g) => !test(g)),
    ),
  ];
}

/**
 * Per-game averages at home and away, in wins and losses, as a starter and
 * off the bench, against the top clubs of the table and the others, and by
 * month. Only games he got on the court.
 *
 * @param topClubs codes of the clubs now in the top `TOP_CLUBS`; without them
 *   there is no opponent split
 */
export function playerSplits(
  games: PlayerGameLine[],
  topClubs: ReadonlySet<string> = new Set(),
): PlayerSplits {
  const played = playedGames(games).toSorted((a, b) => a.date.localeCompare(b.date));
  const months = new Map<string, PlayerGameLine[]>();
  for (const g of played) {
    const key = monthKey(g.date);
    months.set(key, [...(months.get(key) ?? []), g]);
  }
  return {
    venue: pair(played, (g) => g.isHome, ["home", "Home"], ["away", "Away"]),
    result: pair(played, (g) => g.won, ["wins", "Wins"], ["losses", "Losses"]),
    role: pair(played, (g) => g.line.started, ["starter", "Starter"], ["bench", "Bench"]),
    opponent:
      topClubs.size === 0
        ? []
        : pair(
            played,
            (g) => topClubs.has(g.opponent.code),
            ["top", `vs top ${TOP_CLUBS}`],
            ["others", "vs others"],
          ),
    months: [...months].flatMap(([key, list]) => split(key, monthLabel(key), list)),
  };
}

export type GameLogFilter = "all" | "wins" | "losses" | "home" | "away";

export const GAME_LOG_FILTERS: { value: GameLogFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "wins", label: "Wins" },
  { value: "losses", label: "Losses" },
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
];

export function filterGameLog(
  games: PlayerGameLine[],
  filter: GameLogFilter,
): PlayerGameLine[] {
  switch (filter) {
    case "all":
      return games;
    case "wins":
      return games.filter((g) => g.won);
    case "losses":
      return games.filter((g) => !g.won);
    case "home":
      return games.filter((g) => g.isHome);
    case "away":
      return games.filter((g) => !g.isHome);
  }
}

export type GameLogSummary = {
  wins: number;
  losses: number;
  bestPir: PlayerGameLine | null;
  bestPoints: PlayerGameLine | null;
};

/**
 * His team's record in the games he played, and his best PIR and points.
 * A tie goes to the later game.
 */
export function gameLogSummary(games: PlayerGameLine[]): GameLogSummary {
  const played = playedGames(games);
  const best = (value: (g: PlayerGameLine) => number) =>
    played.reduce<PlayerGameLine | null>(
      (top, g) =>
        top === null ||
        value(g) > value(top) ||
        (value(g) === value(top) && g.date > top.date)
          ? g
          : top,
      null,
    );
  const wins = played.filter((g) => g.won).length;
  return {
    wins,
    losses: played.length - wins,
    bestPir: best((g) => g.line.pir),
    bestPoints: best((g) => g.line.points),
  };
}

export type MonthGroup = { key: string; label: string; games: PlayerGameLine[] };

/** Games by Belgrade month, newest month and newest game first. */
export function groupByMonth(games: PlayerGameLine[]): MonthGroup[] {
  const groups = new Map<string, PlayerGameLine[]>();
  for (const g of games.toSorted((a, b) => b.date.localeCompare(a.date))) {
    const key = monthKey(g.date);
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  return [...groups]
    .toSorted(([a], [b]) => b.localeCompare(a))
    .map(([key, list]) => ({ key, label: monthLabel(key), games: list }));
}
