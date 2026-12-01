/**
 * Logic of the game center tabs: recent form and season meetings (from the
 * schedule), team and game leaders, and the team stat comparison of a played
 * game. Pure functions, no API, DB or React.
 */
import type { Player, TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { shootingPct, type StatKey, type StatRow } from "./boxScore";
import type { GamePlayerLine } from "./game";
import { leadersFor } from "./leaders";
import { type Result, teamGames } from "./standings";

/** One played game of a club, from its point of view. */
export type RecentResult = {
  gameCode: number;
  date: string;
  opponent: TeamSummary;
  isHome: boolean;
  teamScore: number;
  opponentScore: number;
  result: Result;
};

/** The club's last `count` played games, oldest first (by date, never by index). */
export function recentResults(
  teamCode: string,
  schedule: ScheduledGame[],
  count = 5,
): RecentResult[] {
  return teamGames(teamCode, schedule)
    .results.slice(0, count)
    .toReversed()
    .map((g) => {
      const isHome = g.home.code === teamCode;
      const teamScore = isHome ? g.homeScore : g.awayScore;
      const opponentScore = isHome ? g.awayScore : g.homeScore;
      return {
        gameCode: g.gameCode,
        date: g.date,
        opponent: isHome ? g.away : g.home,
        isHome,
        teamScore,
        opponentScore,
        result: teamScore > opponentScore ? "W" : "L",
      };
    });
}

/** The other games between the two clubs this season (played or not), by date. */
export function seasonMeetings(
  teamA: string,
  teamB: string,
  schedule: ScheduledGame[],
  excludeGameCode: number,
): ScheduledGame[] {
  const pair = new Set([teamA, teamB]);
  return schedule
    .filter(
      (g) =>
        g.gameCode !== excludeGameCode &&
        g.home.code !== g.away.code &&
        pair.has(g.home.code) &&
        pair.has(g.away.code),
    )
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

export type LeaderKey = "points" | "rebounds" | "assists" | "pir";

/** Short labels, the same as the game leaders' (they share `LeaderTable`). */
export const LEADER_KEYS: { key: LeaderKey; label: string }[] = [
  { key: "points", label: "PTS" },
  { key: "rebounds", label: "REB" },
  { key: "assists", label: "AST" },
  { key: "pir", label: "PIR" },
];

export type TeamLeader = { key: LeaderKey; label: string; player: Player; value: number };

/**
 * The club's season leader (per game) in points, rebounds, assists and PIR,
 * among its current players who played at least half of what its busiest
 * player did (`leadersFor`).
 */
export function teamLeaders(players: Player[], teamCode: string): TeamLeader[] {
  const mine = players.filter((p) => p.team.code === teamCode);
  return LEADER_KEYS.flatMap(({ key, label }) => {
    const [player] = leadersFor(mine, key, 1);
    return player?.averages ? [{ key, label, player, value: player.averages[key] }] : [];
  });
}

type ShotField =
  "twoMade" | "twoAttempted" | "threeMade" | "threeAttempted" | "ftMade" | "ftAttempted";

/** One row of the game leaders: a counting stat, or a shooting percentage. */
export type GameLeaderStat = {
  key: string;
  label: string;
  /** Turnovers: the side whose leader has fewer is the better one. */
  lowerIsBetter?: boolean;
} & (
  | { kind: "count"; field: StatKey }
  | { kind: "pct"; made: ShotField; attempted: ShotField; minAttempts: number }
);

/**
 * Minimum attempts for a shooting leader, so 1/1 is never "the best 3P%".
 * Roughly what a regular shooter takes in one game.
 */
export const MIN_ATTEMPTS = { two: 4, three: 3, ft: 4 } as const;

export const GAME_LEADER_STATS: GameLeaderStat[] = [
  { key: "pir", label: "PIR", kind: "count", field: "pir" },
  { key: "pts", label: "PTS", kind: "count", field: "points" },
  { key: "oreb", label: "OREB", kind: "count", field: "offRebounds" },
  { key: "dreb", label: "DREB", kind: "count", field: "defRebounds" },
  { key: "reb", label: "REB", kind: "count", field: "rebounds" },
  { key: "ast", label: "AST", kind: "count", field: "assists" },
  { key: "stl", label: "STL", kind: "count", field: "steals" },
  { key: "blk", label: "BLK", kind: "count", field: "blocks" },
  { key: "to", label: "TO", kind: "count", field: "turnovers", lowerIsBetter: true },
  {
    key: "2p",
    label: "2P%",
    kind: "pct",
    made: "twoMade",
    attempted: "twoAttempted",
    minAttempts: MIN_ATTEMPTS.two,
  },
  {
    key: "3p",
    label: "3P%",
    kind: "pct",
    made: "threeMade",
    attempted: "threeAttempted",
    minAttempts: MIN_ATTEMPTS.three,
  },
  {
    key: "ft",
    label: "FT%",
    kind: "pct",
    made: "ftMade",
    attempted: "ftAttempted",
    minAttempts: MIN_ATTEMPTS.ft,
  },
];

/** One side's leader in one stat. */
export type GameLeader = {
  player: GamePlayerLine;
  /** The number compared between the sides (a percentage for shooting). */
  value: number;
  /** "12", or "83.3%" for shooting. */
  text: string;
  /** Made/attempted ("5/6") for shooting, null otherwise. */
  detail: string | null;
};

export type GameLeaderRow = {
  key: string;
  label: string;
  home: GameLeader | null;
  away: GameLeader | null;
  better: "home" | "away" | null;
};

/** Fewer minutes first, then by name: the same input always gives the same leader. */
const tieBreak = (a: GamePlayerLine, b: GamePlayerLine) =>
  a.line.seconds - b.line.seconds || a.name.localeCompare(b.name);

/**
 * One side's leader in one stat among players who got on the court. A
 * counting stat needs more than 0 (nobody "leads" with 0 blocks), except PIR,
 * which can be 0 or negative. A percentage needs `minAttempts`; with nobody
 * over it the cell stays empty. Ties go to fewer minutes, then name.
 */
export function sideLeader(
  players: GamePlayerLine[],
  isHome: boolean,
  stat: GameLeaderStat,
): GameLeader | null {
  const played = players.filter((p) => p.isHome === isHome && p.line.seconds > 0);

  if (stat.kind === "count") {
    const field = stat.field;
    const [top] = played.toSorted(
      (a, b) => b.line[field] - a.line[field] || tieBreak(a, b),
    );
    if (!top) return null;
    const value = top.line[field];
    if (value <= 0 && field !== "pir") return null;
    return { player: top, value, text: String(value), detail: null };
  }

  const pct = (p: GamePlayerLine) =>
    shootingPct(p.line[stat.made], p.line[stat.attempted])!;
  const [top] = played
    .filter((p) => p.line[stat.attempted] >= stat.minAttempts)
    .toSorted((a, b) => pct(b) - pct(a) || tieBreak(a, b));
  if (!top) return null;
  const value = pct(top);
  return {
    player: top,
    value,
    text: `${value.toFixed(1)}%`,
    detail: `${top.line[stat.made]}/${top.line[stat.attempted]}`,
  };
}

/** Both sides' leaders in every stat of `GAME_LEADER_STATS`, with the better side. */
export function gameLeaderRows(players: GamePlayerLine[]): GameLeaderRow[] {
  return GAME_LEADER_STATS.map((stat) => {
    const home = sideLeader(players, true, stat);
    const away = sideLeader(players, false, stat);
    return {
      key: stat.key,
      label: stat.label,
      home,
      away,
      better: better(home?.value ?? null, away?.value ?? null, stat.lowerIsBetter),
    };
  });
}

/** One row of the team stats tab. */
export type ComparisonRow = {
  label: string;
  /** The number the bars are drawn from (a percentage for shooting rows). */
  home: number | null;
  away: number | null;
  homeText: string;
  awayText: string;
  /** The side with the better number; null on a tie or with nothing to compare. */
  better: "home" | "away" | null;
  percent: boolean;
};

const pctText = (made: number, attempted: number) => {
  const pct = shootingPct(made, attempted);
  return `${made}/${attempted} · ${pct == null ? "—" : `${pct.toFixed(1)}%`}`;
};

/** The side with the better number; null on a tie or when a side has none. */
export function better(
  home: number | null,
  away: number | null,
  lowerIsBetter = false,
): ComparisonRow["better"] {
  if (home == null || away == null || home === away) return null;
  return home > away !== lowerIsBetter ? "home" : "away";
}

/**
 * The two teams' box score totals side by side: shooting as made/attempted
 * with the percentage from those sums (FG = 2P + 3P), then the counting
 * stats. For turnovers and fouls fewer is better.
 */
export function teamComparison(home: StatRow, away: StatRow): ComparisonRow[] {
  const h = home.values;
  const a = away.values;

  const shooting = (
    label: string,
    made: (v: StatRow["values"]) => number,
    attempted: (v: StatRow["values"]) => number,
  ): ComparisonRow => {
    const hp = shootingPct(made(h), attempted(h));
    const ap = shootingPct(made(a), attempted(a));
    return {
      label,
      home: hp,
      away: ap,
      homeText: pctText(made(h), attempted(h)),
      awayText: pctText(made(a), attempted(a)),
      better: better(hp, ap),
      percent: true,
    };
  };

  const count = (
    label: string,
    key: keyof StatRow["values"],
    lowerIsBetter = false,
  ): ComparisonRow => ({
    label,
    home: h[key],
    away: a[key],
    homeText: String(h[key]),
    awayText: String(a[key]),
    better: better(h[key], a[key], lowerIsBetter),
    percent: false,
  });

  return [
    shooting(
      "Field goals",
      (v) => v.twoMade + v.threeMade,
      (v) => v.twoAttempted + v.threeAttempted,
    ),
    shooting(
      "2-pointers",
      (v) => v.twoMade,
      (v) => v.twoAttempted,
    ),
    shooting(
      "3-pointers",
      (v) => v.threeMade,
      (v) => v.threeAttempted,
    ),
    shooting(
      "Free throws",
      (v) => v.ftMade,
      (v) => v.ftAttempted,
    ),
    count("Offensive rebounds", "offRebounds"),
    count("Defensive rebounds", "defRebounds"),
    count("Total rebounds", "rebounds"),
    count("Assists", "assists"),
    count("Steals", "steals"),
    count("Turnovers", "turnovers", true),
    count("Blocks", "blocks"),
    count("Fouls", "foulsCommitted", true),
    count("PIR", "pir"),
  ];
}

/** One row of the "Match information" card; referees take one line each. */
export type MatchFact = { label: string; lines: string[] };

/** The game fields the match information card reads (a `GameDetail` fits). */
export type MatchInfoInput = {
  played: boolean;
  venue: string | null;
  audience: number | null;
  capacity: number | null;
  referees: string[];
};

const count = (n: number) => n.toLocaleString("en-GB");

/**
 * Arena, attendance against capacity ("6,337 / 8,300") and referees. Before a
 * game there is no attendance, so only the capacity shows; referees appear
 * only once the league publishes them. Rows without data are left out.
 */
export function matchInfo(game: MatchInfoInput): MatchFact[] {
  const facts: MatchFact[] = [];
  if (game.venue) facts.push({ label: "Arena", lines: [game.venue] });

  if (game.played && game.audience != null) {
    const attendance =
      game.capacity != null
        ? `${count(game.audience)} / ${count(game.capacity)}`
        : count(game.audience);
    facts.push({ label: "Attendance", lines: [attendance] });
  } else if (game.capacity != null) {
    facts.push({ label: "Capacity", lines: [count(game.capacity)] });
  }

  if (game.referees.length > 0) facts.push({ label: "Referees", lines: game.referees });
  return facts;
}
