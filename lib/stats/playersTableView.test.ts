import { describe, expect, it } from "vitest";

import {
  minGamesThreshold,
  packSeason,
  playerSeasons,
  seasonStatRow,
  unpackSeason,
} from "./playersTableView";
import type { DetailedClubTotals } from "./teamView";

const totals = (over: Partial<DetailedClubTotals>): DetailedClubTotals => ({
  playerCode: "P1",
  teamCode: "PAR",
  squadGames: 2,
  games: 2,
  lastSquadDate: null,
  seconds: 2400,
  points: 20,
  twoMade: 6,
  twoAttempted: 10,
  threeMade: 2,
  threeAttempted: 4,
  ftMade: 2,
  ftAttempted: 2,
  rebounds: 8,
  assists: 4,
  steals: 2,
  blocks: 1,
  turnovers: 3,
  pir: 24,
  starts: 1,
  offRebounds: 2,
  defRebounds: 6,
  blocksAgainst: 1,
  foulsCommitted: 5,
  foulsDrawn: 6,
  plusMinus: -7,
  ...over,
});

describe("playerSeasons", () => {
  it("sums a transferred player's clubs into one season", () => {
    const seasons = playerSeasons([
      totals({ teamCode: "PAR" }),
      totals({ teamCode: "RED", games: 3, starts: 3, points: 40, threeAttempted: 6 }),
      totals({ playerCode: "P2", games: 0, squadGames: 4 }),
    ]);
    const p1 = seasons.get("P1")!;
    expect(p1.games).toBe(5);
    expect(p1.starts).toBe(4);
    expect(p1.values.points).toBe(60);
    expect(p1.values.threeAttempted).toBe(10);
    // Only squad games, never on the court: no row
    expect(seasons.has("P2")).toBe(false);
  });
});

describe("seasonStatRow", () => {
  const season = playerSeasons([totals({ games: 4, seconds: 4 * 1800, points: 60 })]).get(
    "P1",
  )!;

  it("gives per game, totals and per 36 minutes", () => {
    expect(seasonStatRow(season, "averages").values.points).toBe(15);
    expect(seasonStatRow(season, "totals").values.points).toBe(60);
    // 30 minutes a game: 15 points per 30 is 18 per 36
    expect(seasonStatRow(season, "per36").values.points).toBeCloseTo(18);
    expect(seasonStatRow(season, "totals").twoPct).toBe(60);
  });

  it("survives packing for the browser", () => {
    expect(unpackSeason(packSeason(season))).toEqual(season);
  });
});

describe("minGamesThreshold", () => {
  it("turns the filter choice into games", () => {
    expect(minGamesThreshold("any", 14)).toBe(0);
    expect(minGamesThreshold("10", 14)).toBe(10);
    expect(minGamesThreshold("half", 13)).toBe(7);
  });
});
