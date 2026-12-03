import { describe, expect, it } from "vitest";

import {
  type MonthLine,
  isEligible,
  minGames,
  monthIndex,
  monthTeamRecords,
  rankMonth,
  rankSeason,
  seasonIndex,
} from "./mvp";
import { findMvpMonth } from "./mvpMonths";

function line(
  personCode: string,
  clubCode: string,
  games: number,
  pir: number,
  points = 0,
): MonthLine {
  return { personCode, clubCode, month: "2026-10", games, pir, points };
}

describe("minGames / isEligible", () => {
  it("needs 70 % of the club's games, rounded up", () => {
    expect(minGames(9, 0.7)).toBe(7); // 6.3 → 7
    expect(isEligible(6, 9, 0.7)).toBe(false);
    expect(isEligible(7, 9, 0.7)).toBe(true);
    expect(minGames(5, 0.7)).toBe(4); // 3.5 → 4
    expect(minGames(10, 0.7)).toBe(7); // exactly 7, not 8 (float 7.000000000000001)
  });

  it("needs at least one game, also early in a month", () => {
    expect(minGames(1, 0.7)).toBe(1);
    expect(isEligible(0, 1, 0.7)).toBe(false);
    expect(isEligible(1, 1, 0.7)).toBe(true);
    expect(isEligible(0, 0, 0.7)).toBe(false);
  });

  it("needs half the games for the season", () => {
    expect(minGames(14, 0.5)).toBe(7);
    expect(minGames(15, 0.5)).toBe(8);
  });
});

describe("monthIndex", () => {
  it("scales PIR by 0.8 to 1.0 with the team's win share", () => {
    expect(monthIndex(20, 0, 5)).toBeCloseTo(16);
    expect(monthIndex(20, 5, 5)).toBeCloseTo(20);
    expect(monthIndex(20, 6, 9)).toBeCloseTo(20 * (0.8 + 0.2 * (6 / 9)));
  });
});

describe("seasonIndex", () => {
  it("is plain PIR for the leader who played every game", () => {
    expect(seasonIndex(20, 14, 14, 1)).toBeCloseTo(20);
  });

  it("softly punishes missed games and a low table rank", () => {
    expect(seasonIndex(20, 7, 14, 1)).toBeCloseTo(20 * Math.sqrt(0.5));
    expect(seasonIndex(20, 14, 14, 20)).toBeCloseTo(20 * 0.715);
  });

  it("caps availability at 1 after a transfer", () => {
    expect(seasonIndex(20, 16, 14, 1)).toBeCloseTo(20);
  });
});

describe("monthTeamRecords", () => {
  const october = findMvpMonth("2026-10")!;
  const game = (
    round: number,
    home: string,
    away: string,
    hs: number,
    as: number,
    extra = {},
  ) => ({
    round,
    phase: "RS",
    played: true,
    home: { code: home },
    away: { code: away },
    homeScore: hs,
    awayScore: as,
    ...extra,
  });

  it("counts only played regular-season games in the month's rounds", () => {
    const records = monthTeamRecords(
      [
        game(1, "PAM", "OLY", 90, 80),
        game(9, "OLY", "PAM", 85, 70),
        game(10, "PAM", "OLY", 90, 80), // November
        game(3, "PAM", "MAD", 0, 0, { played: false }),
        game(4, "PAM", "MAD", 90, 70, { phase: "PO" }),
      ],
      october,
    );
    expect(records.get("PAM")).toEqual({ games: 2, wins: 1 });
    expect(records.get("OLY")).toEqual({ games: 2, wins: 1 });
    expect(records.has("MAD")).toBe(false);
  });
});

describe("rankMonth", () => {
  const records = new Map([
    ["OLY", { games: 9, wins: 7 }],
    ["PAM", { games: 9, wins: 6 }],
    ["HTA", { games: 9, wins: 6 }],
  ]);

  it("ranks by index and leaves out players below 70 %", () => {
    const rows = rankMonth(
      [
        line("vez", "OLY", 9, 9 * 22.3, 160),
        line("mon", "OLY", 6, 6 * 24, 90), // 6 of 9: out
        line("sho", "PAM", 9, 186, 154),
      ],
      records,
    );
    expect(rows.map((r) => r.personCode)).toEqual(["vez", "sho"]);
    expect(rows[1]).toMatchObject({ games: 9, teamGames: 9, teamWins: 6, totalPir: 186 });
  });

  it("breaks a tie on index with points per game", () => {
    // Same PIR, same team record: Shorts scored more than Bryant.
    const rows = rankMonth(
      [line("bry", "HTA", 9, 186, 123), line("sho", "PAM", 9, 186, 154)],
      records,
    );
    expect(rows.map((r) => r.personCode)).toEqual(["sho", "bry"]);
  });

  it("counts a player who changed clubs only for his main club", () => {
    const rows = rankMonth([line("tr", "OLY", 2, 60), line("tr", "PAM", 7, 70)], records);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ clubCode: "PAM", games: 7, avgPir: 10 });
  });

  it("is empty when the month has not started", () => {
    expect(rankMonth([], new Map())).toEqual([]);
  });

  it("works after one round: one game is enough", () => {
    const rows = rankMonth(
      [line("a", "OLY", 1, 30), line("b", "PAM", 0, 0)],
      new Map([
        ["OLY", { games: 1, wins: 1 }],
        ["PAM", { games: 1, wins: 0 }],
      ]),
    );
    expect(rows.map((r) => r.personCode)).toEqual(["a"]);
    expect(rows[0].index).toBeCloseTo(30);
  });
});

describe("rankSeason", () => {
  const teams = new Map([
    ["OLY", { games: 14, wins: 12, rank: 1 }],
    ["PAM", { games: 14, wins: 10, rank: 3 }],
  ]);

  it("uses table rank and availability, and needs half the games", () => {
    const rows = rankSeason(
      [
        { personCode: "vez", clubCode: "OLY", games: 14, avgPir: 23.9, avgPoints: 19 },
        { personCode: "sho", clubCode: "PAM", games: 14, avgPir: 19.8, avgPoints: 17 },
        { personCode: "inj", clubCode: "OLY", games: 6, avgPir: 30, avgPoints: 20 },
        { personCode: "x", clubCode: "XXX", games: 14, avgPir: 40, avgPoints: 30 },
      ],
      teams,
    );
    expect(rows.map((r) => r.personCode)).toEqual(["vez", "sho"]);
    expect(rows[1].index).toBeCloseTo(19.8 * 0.97);
    expect(rows[1].teamRank).toBe(3);
  });
});
