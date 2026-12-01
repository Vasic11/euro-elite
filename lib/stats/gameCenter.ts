/**
 * Logic of the game center tabs: recent form and season meetings (from the
 * schedule), team and game leaders, and the team stat comparison of a played
 * game. Pure functions, no API, DB or React.
 */
import type { Player, TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { shootingPct, type StatRow } from "./boxScore";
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

export const LEADER_KEYS: { key: LeaderKey; label: string }[] = [
  { key: "points", label: "Points" },
  { key: "rebounds", label: "Rebounds" },
  { key: "assists", label: "Assists" },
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

export type GameLeader = {
  key: LeaderKey;
  label: string;
  player: GamePlayerLine;
  value: number;
};

/**
 * The best player of one side in points, rebounds, assists and PIR in this
 * game. A tie goes to whoever needed fewer minutes, then by name, so the
 * result never depends on the order of the box score.
 */
export function gameLeaders(players: GamePlayerLine[], isHome: boolean): GameLeader[] {
  const played = players.filter((p) => p.isHome === isHome && p.line.seconds > 0);
  return LEADER_KEYS.flatMap(({ key, label }) => {
    const [player] = played.toSorted(
      (a, b) =>
        b.line[key] - a.line[key] ||
        a.line.seconds - b.line.seconds ||
        a.name.localeCompare(b.name),
    );
    return player ? [{ key, label, player, value: player.line[key] }] : [];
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

function better(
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
