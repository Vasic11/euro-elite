import { describe, expect, it } from "vitest";

import type { ScheduledGame } from "./aggregate";
import {
  currentRound,
  findScheduleTeam,
  gamesOfRound,
  parseRound,
  roundLabel,
  roundNumbers,
  roundShortLabel,
} from "./rounds";

const ZAL = {
  code: "ZAL",
  name: "Zalgiris Kaunas",
  shortName: "Zalgiris",
  crestUrl: null,
};
const PAR = { code: "PAR", name: "Partizan", shortName: "Partizan", crestUrl: null };

function game(
  round: number,
  played: boolean,
  date: string,
  gameCode = round,
  phase = "RS",
): ScheduledGame {
  return {
    gameCode,
    round,
    phase,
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

// The API returns games newest first, so the fixtures are out of order too.
const midSeason = [
  game(3, false, "2026-10-16T18:00:00Z", 6),
  game(3, false, "2026-10-15T18:00:00Z", 5),
  game(2, true, "2026-10-09T18:00:00Z", 4),
  game(2, true, "2026-10-08T18:00:00Z", 3),
  game(1, true, "2026-10-02T18:00:00Z", 2),
  game(1, true, "2026-10-01T18:00:00Z", 1),
];

describe("currentRound", () => {
  it("is the next round once the previous one is fully played", () => {
    expect(currentRound(midSeason)).toBe(3);
  });

  it("stays on a round that is in progress", () => {
    const inProgress = midSeason.map((g) =>
      g.gameCode === 5 ? { ...g, played: true } : g,
    );
    expect(currentRound(inProgress)).toBe(3);
  });

  it("stays on an earlier round while a postponed game is unplayed", () => {
    const postponed = midSeason.map((g) =>
      g.gameCode === 3 ? { ...g, played: false } : g,
    );
    expect(currentRound(postponed)).toBe(2);
  });

  it("is round 1 before the season starts", () => {
    expect(currentRound(midSeason.map((g) => ({ ...g, played: false })))).toBe(1);
  });

  it("is the last round once every game is played", () => {
    expect(currentRound(midSeason.map((g) => ({ ...g, played: true })))).toBe(3);
  });

  it("is null for an empty schedule", () => {
    expect(currentRound([])).toBeNull();
  });
});

describe("roundNumbers and gamesOfRound", () => {
  it("lists rounds lowest first", () => {
    expect(roundNumbers(midSeason)).toEqual([1, 2, 3]);
  });

  it("returns one round by date", () => {
    expect(gamesOfRound(midSeason, 3).map((g) => g.gameCode)).toEqual([5, 6]);
    expect(gamesOfRound(midSeason, 9)).toEqual([]);
  });
});

describe("roundLabel", () => {
  it("names regular season rounds and later phases", () => {
    expect(roundLabel(12, "RS")).toBe("Round 12");
    expect(roundLabel(35, "PO")).toBe("Playoffs, round 35");
    expect(roundShortLabel(12, "RS")).toBe("12");
    expect(roundShortLabel(35, "PO")).toBe("35, Playoffs");
  });
});

describe("parseRound", () => {
  it("accepts a round in the schedule", () => {
    expect(parseRound("2", midSeason)).toBe(2);
  });

  it.each(["0", "01", "abc", "2.5", "-1", "", "4", "999"])("rejects %j", (param) => {
    expect(parseRound(param, midSeason)).toBeNull();
  });

  it("accepts a round added to the schedule after the build", () => {
    expect(parseRound("35", midSeason)).toBeNull();
    const withPlayoffs = [
      ...midSeason,
      game(35, false, "2027-04-20T18:00:00Z", 300, "PO"),
    ];
    expect(parseRound("35", withPlayoffs)).toBe(35);
  });
});

describe("findScheduleTeam", () => {
  it("finds a club by its lowercase code", () => {
    expect(findScheduleTeam("par", midSeason)).toBe(PAR);
  });

  it.each(["ZAL", "xyz", "", "constructor", "zal/"])("rejects %j", (param) => {
    expect(findScheduleTeam(param, midSeason)).toBeNull();
  });
});
