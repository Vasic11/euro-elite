import { describe, expect, it } from "vitest";

import {
  type PrerenderGame,
  type PrerenderPlayer,
  prerenderGameCodes,
  prerenderPlayerCodes,
  WARM_UPCOMING_MAX,
  warmUpcomingCodes,
} from "./prerender";

const HOUR = 60 * 60 * 1000;
// Monday 21 Dec 2026, 12:00 UTC.
const NOW = Date.parse("2026-12-21T12:00:00.000Z");
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

const game = (gameCode: number, round: number, played: boolean, hours: number) =>
  ({ gameCode, round, played, date: at(hours) }) satisfies PrerenderGame;

/** Two games per round; rounds 15-17 played, 18 on Tuesday, 19 on Thursday. */
const SEASON: PrerenderGame[] = [
  game(1, 15, true, -14 * 24),
  game(2, 15, true, -14 * 24),
  game(3, 16, true, -7 * 24),
  game(4, 16, true, -7 * 24),
  game(5, 17, true, -4 * 24),
  game(6, 17, true, -4 * 24),
  game(7, 18, false, 30),
  game(8, 18, false, 32),
  game(9, 19, false, 78),
  game(10, 19, false, 80),
  game(11, 20, false, 8 * 24),
];

describe("prerenderGameCodes", () => {
  it("builds the last two played rounds and the next round", () => {
    expect(prerenderGameCodes(SEASON, NOW)).toEqual(["3", "4", "5", "6", "7", "8"]);
  });

  it("adds games of a later round tipping off within 72 h (double-round week)", () => {
    // Wednesday noon: round 18 (Tuesday) played, round 19 within hours.
    const later = NOW + 48 * HOUR;
    const schedule = SEASON.map((g) => (g.round === 18 ? { ...g, played: true } : g));
    expect(prerenderGameCodes(schedule, later)).toEqual(["5", "6", "7", "8", "9", "10"]);
    // On Monday round 19 starts in 78 h: outside the window, not built.
    expect(prerenderGameCodes(SEASON, NOW)).not.toContain("9");
    // Monday night: round 19 now starts within 72 h too.
    const night = NOW + 10 * HOUR;
    expect(prerenderGameCodes(SEASON, night)).toEqual(
      expect.arrayContaining(["7", "8", "9", "10"]),
    );
  });

  it("builds a whole round in progress, unplayed games included", () => {
    const schedule = SEASON.map((g) => (g.gameCode === 7 ? { ...g, played: true } : g));
    expect(prerenderGameCodes(schedule, NOW + 31 * HOUR)).toEqual(
      expect.arrayContaining(["5", "6", "7", "8"]),
    );
  });

  it("is not pinned to an old round by a postponed game", () => {
    const schedule = [...SEASON, game(99, 12, false, -40 * 24)];
    const codes = prerenderGameCodes(schedule, NOW);
    expect(codes).not.toContain("99");
    expect(codes).toEqual(expect.arrayContaining(["7", "8"]));
  });

  it("keeps a game that started less than 3 h ago as the next one", () => {
    const schedule = [...SEASON.filter((g) => g.round < 18), game(7, 18, false, -2)];
    expect(prerenderGameCodes(schedule, NOW)).toContain("7");
  });

  it("follows the season into the play-in (round 39+)", () => {
    const schedule = [
      game(370, 37, true, -9 * 24),
      game(380, 38, true, -5 * 24),
      game(390, 39, false, 26),
      game(391, 39, false, 28),
    ];
    expect(prerenderGameCodes(schedule, NOW)).toEqual(["370", "380", "390", "391"]);
  });

  it("builds the first round before the season and nothing for an empty schedule", () => {
    const before = [
      game(1, 1, false, 5 * 24),
      game(2, 1, false, 5 * 24),
      game(3, 2, false, 9 * 24),
    ];
    expect(prerenderGameCodes(before, NOW)).toEqual(["1", "2"]);
    expect(prerenderGameCodes([], NOW)).toEqual([]);
  });
});

describe("prerenderPlayerCodes", () => {
  const player = (code: string, games: number, minutes: number): PrerenderPlayer => ({
    code,
    averages: { games, minutes },
  });

  it("takes the players with the most total minutes, ties by code", () => {
    const players = [
      player("003", 10, 20), // 200
      player("001", 5, 30), // 150
      player("002", 8, 25), // 200
      player("004", 1, 10), // 10
    ];
    expect(prerenderPlayerCodes(players, 3)).toEqual(["002", "003", "001"]);
  });

  it("leaves out players who have not played", () => {
    const players = [
      { code: "009", averages: null },
      player("008", 0, 0),
      player("007", 1, 5),
    ];
    expect(prerenderPlayerCodes(players)).toEqual(["007"]);
  });

  it("returns nothing for a limit of 0 or less", () => {
    expect(prerenderPlayerCodes([player("001", 1, 1)], 0)).toEqual([]);
    expect(prerenderPlayerCodes([player("001", 1, 1)], -1)).toEqual([]);
  });
});

describe("warmUpcomingCodes", () => {
  it("takes unplayed games tipping off within the next 24 h", () => {
    const schedule = [
      game(1, 18, false, 23), // in
      game(2, 18, false, 25), // out: after 24 h
      game(3, 18, false, -1), // out: already started
      game(4, 18, true, 2), // out: played
      game(5, 18, false, 0), // in: tips off now
    ];
    expect(warmUpcomingCodes(schedule, NOW)).toEqual([5, 1]);
  });

  it(`keeps at most ${WARM_UPCOMING_MAX}, the earliest first`, () => {
    const schedule = Array.from({ length: 12 }, (_, i) =>
      game(100 + i, 18, false, 12 - i),
    );
    expect(warmUpcomingCodes(schedule, NOW)).toEqual([
      111, 110, 109, 108, 107, 106, 105, 104, 103, 102,
    ]);
  });
});
