import { describe, expect, it } from "vitest";

import { liveGamesAt } from "./liveGames";

const now = Date.parse("2026-12-18T19:00:00Z");
const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();

describe("liveGamesAt", () => {
  it("splits live games from games tipping off within 10 min, by code", () => {
    const result = liveGamesAt(
      [
        { gameCode: 179, date: at(-90), played: false },
        { gameCode: 176, date: at(-30), played: false },
        { gameCode: 182, date: at(8), played: false },
        { gameCode: 181, date: at(3), played: false },
        { gameCode: 183, date: at(20), played: false },
        { gameCode: 175, date: at(-60), played: true },
      ],
      now,
    );
    expect(result.live.map((g) => g.gameCode)).toEqual([176, 179]);
    expect(result.soon).toEqual([181, 182]);
    expect(result.startsSoon).toBe(true);
    expect(result.startsWithin2h).toBe(true);
  });

  it("nothing about to start: soon is empty, startsSoon false", () => {
    const result = liveGamesAt([{ gameCode: 176, date: at(-30), played: false }], now);
    expect(result).toEqual({
      live: [{ gameCode: 176, date: at(-30) }],
      soon: [],
      startsSoon: false,
      startsWithin2h: false,
    });
  });

  it("startsWithin2h: an unplayed game tips off in 2 h or less", () => {
    const next = (minutes: number, played = false) =>
      liveGamesAt([{ gameCode: 190, date: at(minutes), played }], now);
    expect(next(11)).toMatchObject({ startsSoon: false, startsWithin2h: true });
    expect(next(120)).toMatchObject({ startsSoon: false, startsWithin2h: true });
    expect(next(121).startsWithin2h).toBe(false);
    expect(next(60, true).startsWithin2h).toBe(false);
  });
});
