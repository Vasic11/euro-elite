import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { PlayerClubTotals } from "./aggregate";
import { type DetailedBoxLine, type PlayerGameLine, statRow } from "./boxScore";
import {
  filterGameLog,
  gameLogSummary,
  groupByMonth,
  monthLabel,
  per36,
  playerSplits,
  seasonRanks,
  topRanks,
} from "./playerView";

function totals(
  playerCode: string,
  games: number,
  overrides: Partial<PlayerClubTotals> = {},
): PlayerClubTotals {
  return {
    playerCode,
    teamCode: "T",
    squadGames: games,
    games,
    lastSquadDate: null,
    seconds: games * 1200,
    points: games * 10,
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
    pir: games * 10,
    ...overrides,
  };
}

describe("seasonRanks", () => {
  it("ranks per game, ties share a place", () => {
    const ranks = seasonRanks(
      [
        totals("A", 10, { points: 200 }),
        totals("B", 10, { points: 150 }),
        totals("C", 10, { points: 150 }),
        totals("D", 10, { points: 100 }),
      ],
      "D",
    );
    expect(ranks.points?.rank).toBe(4);
    expect(
      seasonRanks(
        [totals("B", 10, { points: 150 }), totals("C", 10, { points: 150 })],
        "C",
      ).points,
    ).toEqual({ rank: 1, of: 2 });
  });

  it("adds up the clubs of a transferred player", () => {
    const ranks = seasonRanks(
      [
        totals("A", 10, { points: 150 }),
        totals("X", 5, { points: 100, teamCode: "OLD" }),
        totals("X", 5, { points: 100, teamCode: "NEW" }),
      ],
      "X",
    );
    expect(ranks.points?.rank).toBe(1);
  });

  it("needs the leaders' minimum of games, also from the others", () => {
    // Most games is 10, so the minimum is 5.
    expect(seasonRanks([totals("A", 10), totals("X", 4, { points: 400 })], "X")).toEqual(
      {},
    );
    const ranks = seasonRanks([totals("A", 10), totals("X", 4, { points: 400 })], "A");
    expect(ranks.points?.rank).toBe(1);
  });

  it("ranks a percentage only with enough attempts", () => {
    const shooter = totals("S", 10, { threeMade: 15, threeAttempted: 30 });
    const lucky = totals("L", 10, { threeMade: 2, threeAttempted: 2 });
    expect(seasonRanks([shooter, lucky], "S").threePct?.rank).toBe(1);
    expect(seasonRanks([shooter, lucky], "L").threePct).toBeUndefined();
    // Never shot a three: no rank at all.
    expect(seasonRanks([shooter, totals("N", 10)], "N").threePct).toBeUndefined();
  });

  it("ranks minutes per game: seconds of every club over all games, most first", () => {
    const list = [
      // 30:00 a game over 10 games.
      totals("A", 10, { seconds: 10 * 1800 }),
      // Most seconds in total, but 25:00 a game over 14 games.
      totals("B", 14, { seconds: 14 * 1500 }),
      // Transfer: 6 games at 34:00 and 6 at 30:00 -> 32:00 a game.
      totals("T", 6, { seconds: 6 * 2040, teamCode: "OLD" }),
      totals("T", 6, { seconds: 6 * 1800, teamCode: "NEW" }),
      // 40:00 a game, but 3 games of 14 is under the minimum (7).
      totals("X", 3, { seconds: 3 * 2400 }),
    ];
    expect(seasonRanks(list, "T").minutes?.rank).toBe(1);
    expect(seasonRanks(list, "A").minutes?.rank).toBe(2);
    expect(seasonRanks(list, "B").minutes?.rank).toBe(3);
    expect(seasonRanks(list, "X").minutes).toBeUndefined();
  });

  it("counts the qualified players of each category, past the top 30 too", () => {
    const list = [
      ...Array.from({ length: 40 }, (_, i) =>
        totals(`P${i}`, 10, { points: 400 - i, threeMade: 10, threeAttempted: 20 }),
      ),
      // Too few threes for the percentage: in the points field, not in 3FG%.
      totals("Z", 10, { points: 1, threeMade: 1, threeAttempted: 2 }),
      // Too few games: in no field at all.
      totals("Y", 2, { points: 999 }),
    ];
    expect(seasonRanks(list, "Z").points).toEqual({ rank: 41, of: 41 });
    expect(seasonRanks(list, "Z").threePct).toBeUndefined();
    expect(seasonRanks(list, "P35").points).toEqual({ rank: 36, of: 41 });
    expect(seasonRanks(list, "P35").threePct).toEqual({ rank: 1, of: 40 });
  });
});

describe("topRanks", () => {
  it("keeps only the places in the top 30", () => {
    expect(
      topRanks({ points: { rank: 30, of: 180 }, assists: { rank: 31, of: 180 } }),
    ).toEqual({ points: { rank: 30, of: 180 } });
  });
});

function line(overrides: Partial<DetailedBoxLine> = {}): DetailedBoxLine {
  return {
    playerCode: "P",
    teamCode: "T",
    started: false,
    seconds: 1200,
    points: 10,
    twoMade: 4,
    twoAttempted: 8,
    threeMade: 0,
    threeAttempted: 2,
    ftMade: 2,
    ftAttempted: 2,
    rebounds: 4,
    assists: 2,
    steals: 1,
    blocks: 0,
    turnovers: 1,
    pir: 12,
    offRebounds: 1,
    defRebounds: 3,
    blocksAgainst: 0,
    foulsCommitted: 2,
    foulsDrawn: 3,
    plusMinus: 5,
    ...overrides,
  };
}

const club = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});

function game(
  gameCode: number,
  date: string,
  overrides: Partial<Omit<PlayerGameLine, "line">> = {},
  lineOverrides: Partial<DetailedBoxLine> = {},
): PlayerGameLine {
  return {
    gameCode,
    round: gameCode,
    date,
    team: club("T"),
    opponent: club("O"),
    opponentTvCode: "OPP",
    isHome: true,
    teamScore: 80,
    opponentScore: 70,
    won: true,
    line: line(lineOverrides),
    ...overrides,
  };
}

describe("per36", () => {
  it("scales every counting stat to 36 minutes, percentages stay", () => {
    const row = statRow([line({ seconds: 18 * 60, points: 10 })], "totals")!;
    const scaled = per36(row);
    expect(scaled.mode).toBe("averages");
    expect(scaled.values.points).toBe(20);
    expect(scaled.values.seconds).toBe(36 * 60);
    expect(scaled.values.plusMinus).toBe(10);
    expect(scaled.twoPct).toBe(row.twoPct);
    expect(scaled.games).toBe(1);
  });

  it("is the same from totals and from averages", () => {
    const lines = [
      line({ seconds: 600, points: 4 }),
      line({ seconds: 1800, points: 20 }),
    ];
    expect(per36(statRow(lines, "totals")!).values.points).toBeCloseTo(
      per36(statRow(lines, "averages")!).values.points,
    );
  });
});

describe("playerSplits", () => {
  const games = [
    game(1, "2026-10-02T18:00:00Z", { isHome: true, won: true }, { points: 20 }),
    game(2, "2026-10-09T18:00:00Z", { isHome: false, won: false }, { points: 10 }),
    // 23:30 UTC on 31 Oct is already November in Belgrade.
    game(3, "2026-10-31T23:30:00Z", { isHome: false, won: true }, { points: 30 }),
    game(4, "2026-11-12T18:00:00Z", {}, { seconds: 0 }),
  ];
  const splits = playerSplits(games);

  it("splits home/away and wins/losses, skipping squad-only games", () => {
    expect(splits.venue.map((s) => [s.label, s.row.games, s.row.values.points])).toEqual([
      ["Home", 1, 20],
      ["Away", 2, 20],
    ]);
    expect(splits.result.map((s) => [s.label, s.row.games])).toEqual([
      ["Wins", 2],
      ["Losses", 1],
    ]);
  });

  it("splits by Belgrade month, oldest first", () => {
    expect(splits.months.map((s) => [s.label, s.row.games])).toEqual([
      ["October 2026", 2],
      ["November 2026", 1],
    ]);
  });

  it("leaves out an empty side", () => {
    expect(playerSplits([games[0]]).venue.map((s) => s.key)).toEqual(["home"]);
  });

  it("splits starter and bench", () => {
    const role = playerSplits([
      game(1, "2026-10-02T18:00:00Z", {}, { started: true, points: 20 }),
      game(2, "2026-10-09T18:00:00Z", {}, { started: false, points: 6 }),
      game(3, "2026-10-16T18:00:00Z", {}, { started: false, points: 10 }),
    ]).role;
    expect(role.map((s) => [s.label, s.row.games, s.row.values.points])).toEqual([
      ["Starter", 1, 20],
      ["Bench", 2, 8],
    ]);
    // Never started: no starter row.
    expect(playerSplits([games[0]]).role.map((s) => s.key)).toEqual(["bench"]);
  });

  it("splits by the opponent's place in the table, only with a table", () => {
    const list = [
      game(1, "2026-10-02T18:00:00Z", { opponent: club("TOP") }, { points: 20 }),
      game(2, "2026-10-09T18:00:00Z", { opponent: club("LOW") }, { points: 10 }),
      game(3, "2026-10-16T18:00:00Z", { opponent: club("TOP") }, { points: 30 }),
    ];
    const opponent = playerSplits(list, new Set(["TOP"])).opponent;
    expect(opponent.map((s) => [s.label, s.row.games, s.row.values.points])).toEqual([
      ["vs top 6", 2, 25],
      ["vs others", 1, 10],
    ]);
    expect(playerSplits(list).opponent).toEqual([]);
  });
});

describe("game log helpers", () => {
  const games = [
    game(1, "2026-10-02T18:00:00Z", { won: true, isHome: true }, { pir: 20, points: 15 }),
    game(
      2,
      "2026-11-09T18:00:00Z",
      { won: false, isHome: false },
      { pir: 8, points: 15 },
    ),
    game(3, "2026-11-20T18:00:00Z", { won: true, isHome: false }, { pir: 20, points: 9 }),
  ];

  it("filters", () => {
    const codes = (f: Parameters<typeof filterGameLog>[1]) =>
      filterGameLog(games, f).map((g) => g.gameCode);
    expect(codes("all")).toEqual([1, 2, 3]);
    expect(codes("wins")).toEqual([1, 3]);
    expect(codes("losses")).toEqual([2]);
    expect(codes("home")).toEqual([1]);
    expect(codes("away")).toEqual([2, 3]);
  });

  it("sums up the record and the best games (a tie goes to the later game)", () => {
    const summary = gameLogSummary([
      ...games,
      game(4, "2026-12-01T18:00:00Z", {}, { seconds: 0, pir: 99 }),
    ]);
    expect(summary.wins).toBe(2);
    expect(summary.losses).toBe(1);
    expect(summary.bestPir?.gameCode).toBe(3);
    expect(summary.bestPoints?.gameCode).toBe(2);
    expect(gameLogSummary([])).toEqual({
      wins: 0,
      losses: 0,
      bestPir: null,
      bestPoints: null,
    });
  });

  it("groups by month, newest first", () => {
    expect(
      groupByMonth(games).map((m) => [m.label, m.games.map((g) => g.gameCode)]),
    ).toEqual([
      ["November 2026", [3, 2]],
      ["October 2026", [1]],
    ]);
  });

  it("labels a month", () => {
    expect(monthLabel("2027-01")).toBe("January 2027");
  });
});
