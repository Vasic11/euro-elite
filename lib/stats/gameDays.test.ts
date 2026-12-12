import { describe, expect, it } from "vitest";

import type { ScheduledGame } from "./aggregate";
import { defaultDay, gameDays, gamesOfDay, groupByDay, parseDay } from "./gameDays";

const ZAL = {
  code: "ZAL",
  name: "Zalgiris Kaunas",
  shortName: "Zalgiris",
  crestUrl: null,
};
const PAR = { code: "PAR", name: "Partizan", shortName: "Partizan", crestUrl: null };

function game(gameCode: number, date: string, played = false): ScheduledGame {
  return {
    gameCode,
    round: 1,
    phase: "RS",
    date,
    played,
    home: ZAL,
    away: PAR,
    homeScore: 0,
    awayScore: 0,
    homeRegulation: 0,
    awayRegulation: 0,
    overtime: false,
  };
}

// Newest first, as the API sends them.
const schedule = [
  game(4, "2026-12-11T19:30:00Z"),
  game(3, "2026-12-10T23:30:00Z"), // 00:30 on 11 Dec in Belgrade
  game(2, "2026-12-10T19:00:00Z", true),
  game(1, "2026-12-10T17:00:00Z", true),
];

describe("gameDays", () => {
  it("lists Belgrade days once, earliest first", () => {
    expect(gameDays(schedule)).toEqual(["2026-12-10", "2026-12-11"]);
  });

  it("is empty without games", () => {
    expect(gameDays([])).toEqual([]);
  });
});

describe("gamesOfDay", () => {
  it("keeps the games of that Belgrade day, by tip-off", () => {
    expect(gamesOfDay(schedule, "2026-12-10").map((g) => g.gameCode)).toEqual([1, 2]);
    expect(gamesOfDay(schedule, "2026-12-11").map((g) => g.gameCode)).toEqual([3, 4]);
  });
});

describe("groupByDay", () => {
  it("splits sorted games into days", () => {
    const sorted = schedule.toSorted((a, b) => a.date.localeCompare(b.date));
    expect(
      groupByDay(sorted).map((g) => [g.day, g.games.map((x) => x.gameCode)]),
    ).toEqual([
      ["2026-12-10", [1, 2]],
      ["2026-12-11", [3, 4]],
    ]);
  });
});

describe("defaultDay", () => {
  const days = ["2026-12-04", "2026-12-10", "2026-12-11", "2026-12-17"];

  it("is today when today has games", () => {
    expect(defaultDay(days, "2026-12-10")).toBe("2026-12-10");
  });

  it("is the next game day between game days", () => {
    expect(defaultDay(days, "2026-12-12")).toBe("2026-12-17");
  });

  it("is the last game day after the season", () => {
    expect(defaultDay(days, "2027-06-01")).toBe("2026-12-17");
  });

  it("is the first game day before the season", () => {
    expect(defaultDay(days, "2026-09-01")).toBe("2026-12-04");
  });

  it("ignores a postponed game left unplayed on an old date", () => {
    const withPostponed = [
      game(9, "2026-12-04T19:00:00Z"), // postponed: old date, never played
      game(10, "2026-12-10T19:00:00Z", true),
      game(11, "2026-12-17T19:00:00Z"),
    ];
    expect(defaultDay(gameDays(withPostponed), "2026-12-12")).toBe("2026-12-17");
  });

  it("is null without game days", () => {
    expect(defaultDay([], "2026-12-12")).toBeNull();
  });
});

describe("parseDay", () => {
  const days = ["2026-12-10", "2026-12-11"];

  it("accepts a game day", () => {
    expect(parseDay("2026-12-10", days)).toBe("2026-12-10");
  });

  it("rejects a day without games or a malformed param", () => {
    expect(parseDay("2026-12-12", days)).toBeNull();
    expect(parseDay("2026-13-40", days)).toBeNull();
    expect(parseDay("10-12-2026", days)).toBeNull();
    expect(parseDay("2026-12-10x", days)).toBeNull();
  });
});
