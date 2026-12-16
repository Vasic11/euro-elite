import { describe, expect, it } from "vitest";

import type { StatValues } from "./boxScore";
import {
  formatLeaderValue,
  formatShotSplit,
  LEADER_BOARD_CATEGORIES,
  leaderBoard,
} from "./leadersView";
import type { PlayerSeason } from "./playersTableView";

const category = (id: string) => LEADER_BOARD_CATEGORIES.find((c) => c.id === id)!;

const season = (games: number, values: Partial<StatValues>): PlayerSeason => ({
  games,
  starts: 0,
  values: {
    seconds: 0,
    points: 0,
    twoMade: 0,
    twoAttempted: 0,
    threeMade: 0,
    threeAttempted: 0,
    ftMade: 0,
    ftAttempted: 0,
    offRebounds: 0,
    defRebounds: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    turnovers: 0,
    blocks: 0,
    blocksAgainst: 0,
    foulsCommitted: 0,
    foulsDrawn: 0,
    plusMinus: 0,
    pir: 0,
    ...values,
  },
});

const players = [
  {
    player: "regular",
    season: season(10, { points: 150, threeMade: 10, threeAttempted: 25 }),
  },
  // One great game: leads per game, but has too few games
  { player: "cameo", season: season(2, { points: 50, threeMade: 4, threeAttempted: 4 }) },
  // Enough games, too few threes for the 3FG% list (needs 15 for 10 games)
  { player: "rare", season: season(8, { points: 40, threeMade: 6, threeAttempted: 7 }) },
  {
    player: "shooter",
    season: season(9, { points: 90, threeMade: 9, threeAttempted: 18 }),
  },
];

describe("leaderBoard", () => {
  it("per game: only players with half the games of the most active one", () => {
    const board = leaderBoard(players, category("pts"), "averages");
    expect(board.entries.map((e) => e.player)).toEqual(["regular", "shooter", "rare"]);
    expect(board.entries[0].value).toBe(15);
    expect(board.rule).toBe("Min. 5 games");
  });

  it("totals: everyone who played", () => {
    const board = leaderBoard(players, category("pts"), "totals");
    expect(board.entries.map((e) => e.player)).toEqual([
      "regular",
      "shooter",
      "cameo",
      "rare",
    ]);
    expect(board.rule).toBeNull();
  });

  it("percentages: games and attempts, in both modes", () => {
    for (const mode of ["averages", "totals"] as const) {
      const board = leaderBoard(players, category("3p"), mode);
      expect(board.entries.map((e) => e.player)).toEqual(["shooter", "regular"]);
      expect(board.entries[0].value).toBe(50);
      expect(board.rule).toBe("Min. 5 games, 15 3FG attempts");
      expect(board.entries[0].shots).toEqual({ made: 9, attempted: 18 });
    }
  });

  it("counting categories carry no shots", () => {
    expect(
      leaderBoard(players, category("pts"), "totals").entries[0].shots,
    ).toBeUndefined();
  });

  it("keeps the top count", () => {
    expect(leaderBoard(players, category("pts"), "totals", 2).entries).toHaveLength(2);
  });
});

describe("formatLeaderValue", () => {
  it("formats by category and mode", () => {
    expect(formatLeaderValue(category("3p"), "averages", 45.25)).toBe("45.3%");
    expect(formatLeaderValue(category("pts"), "averages", 17.26)).toBe("17.3");
    expect(formatLeaderValue(category("pts"), "totals", 242)).toBe("242");
    expect(formatLeaderValue(category("min"), "averages", 1694)).toBe("28:14");
  });
});

describe("formatShotSplit", () => {
  it("per game: made and attempted averages, one decimal", () => {
    expect(formatShotSplit({ made: 45, attempted: 112 }, 16, "averages")).toBe("2.8–7.0");
    expect(formatShotSplit({ made: 9, attempted: 18 }, 9, "averages")).toBe("1.0–2.0");
  });

  it("totals: made and attempted", () => {
    expect(formatShotSplit({ made: 45, attempted: 112 }, 16, "totals")).toBe("45–112");
  });

  it("never divides by zero games", () => {
    expect(formatShotSplit({ made: 0, attempted: 0 }, 0, "averages")).toBe("0.0–0.0");
  });
});
