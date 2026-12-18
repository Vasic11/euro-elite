import { describe, expect, it } from "vitest";

import { isGameEvening } from "./evening";

const now = new Date("2026-12-18T21:00:00Z");
const HOUR = 60 * 60 * 1000;
const game = (hoursAgo: number, played: boolean) => ({
  utcDate: new Date(now.getTime() - hoursAgo * HOUR),
  played,
});

describe("isGameEvening", () => {
  it("is false without games", () => {
    expect(isGameEvening([], now)).toBe(false);
  });

  it("is false while today's game has not started yet", () => {
    expect(isGameEvening([game(-1.5, false)], now)).toBe(false);
  });

  it("is true for a game in progress", () => {
    expect(isGameEvening([game(1, false)], now)).toBe(true);
  });

  it("is true for a game that ended and is played", () => {
    expect(isGameEvening([game(3, true)], now)).toBe(true);
  });

  it("stops 6 h after a played game started", () => {
    expect(isGameEvening([game(6, true)], now)).toBe(true);
    expect(isGameEvening([game(6.01, true)], now)).toBe(false);
    expect(isGameEvening([game(7, true)], now)).toBe(false);
  });

  it("keeps following yesterday's game the API has not marked played", () => {
    expect(isGameEvening([game(26, false)], now)).toBe(true);
  });

  it("stops after 48 h for a game that never got played (postponed)", () => {
    expect(isGameEvening([game(48, false)], now)).toBe(true);
    expect(isGameEvening([game(48.01, false)], now)).toBe(false);
    expect(isGameEvening([game(72, false)], now)).toBe(false);
  });

  it("is true when any one game qualifies", () => {
    expect(isGameEvening([game(72, true), game(-24, false), game(2, false)], now)).toBe(
      true,
    );
  });
});
