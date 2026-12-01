import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { PlayerClubTotals, ScheduledGame, TeamSquad } from "./aggregate";
import { leagueRanks, type TeamSeasonStats, teamSeasonStats } from "./teamSeason";

const club = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});

function game(
  gameCode: number,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  played = true,
): ScheduledGame {
  return {
    gameCode,
    round: gameCode,
    phase: "RS",
    date: `2026-10-${String(gameCode).padStart(2, "0")}T18:00:00.000Z`,
    played,
    home: club(home),
    away: club(away),
    homeScore,
    awayScore,
    homeRegulation: homeScore,
    awayRegulation: awayScore,
    overtime: false,
  };
}

function totals(
  teamCode: string,
  playerCode: string,
  values: Partial<PlayerClubTotals>,
): PlayerClubTotals {
  return {
    playerCode,
    teamCode,
    squadGames: 2,
    games: 2,
    lastSquadDate: null,
    seconds: 0,
    points: 0,
    twoMade: 0,
    twoAttempted: 0,
    threeMade: 0,
    threeAttempted: 0,
    ftMade: 0,
    ftAttempted: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    turnovers: 0,
    pir: 0,
    ...values,
  };
}

const squad = (teamCode: string, games: number): TeamSquad => ({
  teamCode,
  gameDates: Array.from({ length: games }, (_, i) => `2026-10-0${i + 1}`),
  lastSquad: [],
});

describe("teamSeasonStats", () => {
  const schedule = [
    game(1, "A", "B", 90, 80),
    game(2, "B", "A", 85, 70),
    game(3, "A", "B", 0, 0, false),
  ];

  it("takes points for and against from played games of the schedule", () => {
    const [a, b] = teamSeasonStats([club("A"), club("B")], schedule, [], []);
    expect(a.games).toBe(2);
    expect(a.values.points).toBe(80);
    expect(a.values.pointsAllowed).toBe(82.5);
    expect(b.values.points).toBe(82.5);
    expect(b.values.pointsAllowed).toBe(80);
  });

  it("sums the players per club and divides by the club's boxed games", () => {
    const [a] = teamSeasonStats(
      [club("A")],
      schedule,
      [
        totals("A", "p1", { rebounds: 40, assists: 20, pir: 100 }),
        totals("A", "p2", { rebounds: 30, assists: 10, pir: 60 }),
        totals("B", "p3", { rebounds: 99 }),
      ],
      [squad("A", 2)],
    );
    expect(a.values.rebounds).toBe(35);
    expect(a.values.assists).toBe(15);
    expect(a.values.pir).toBe(80);
  });

  it("computes percentages from summed makes, not an average of percentages", () => {
    const [a] = teamSeasonStats(
      [club("A")],
      schedule,
      [
        totals("A", "p1", { threeMade: 1, threeAttempted: 1 }),
        totals("A", "p2", {
          threeMade: 0,
          threeAttempted: 9,
          twoMade: 5,
          twoAttempted: 10,
        }),
      ],
      [squad("A", 2)],
    );
    expect(a.values.threePct).toBe(10);
    expect(a.values.fgPct).toBe(30);
  });

  it("leaves values null for a club that has not played", () => {
    const [c] = teamSeasonStats([club("C")], schedule, [], []);
    expect(c.games).toBe(0);
    expect(Object.values(c.values).every((v) => v === null)).toBe(true);
  });
});

describe("leagueRanks", () => {
  const stats = (code: string, points: number | null, turnovers: number | null) =>
    ({
      team: club(code),
      games: 1,
      values: { points, turnovers },
    }) as unknown as TeamSeasonStats;
  const all = [
    stats("A", 80, 12),
    stats("B", 90, 14),
    stats("C", 90.02, 10),
    stats("D", 70, null),
  ];

  it("ranks highest first and lets equal values (at one decimal) share a place", () => {
    const ranks = leagueRanks(all, { key: "points" });
    expect(Object.fromEntries(ranks)).toEqual({ B: 1, C: 1, A: 3, D: 4 });
  });

  it("ranks lowest first when fewer is better and skips clubs without a value", () => {
    const ranks = leagueRanks(all, { key: "turnovers", lowerIsBetter: true });
    expect(Object.fromEntries(ranks)).toEqual({ C: 1, A: 2, B: 3 });
  });
});
