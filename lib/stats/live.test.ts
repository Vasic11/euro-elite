import { describe, expect, it } from "vitest";

import { LIVE_WINDOW_MS, isLiveAt, liveStatus, syncedScore } from "./live";

const date = "2026-12-16T19:15:00Z";
const tip = Date.parse(date);

describe("isLiveAt", () => {
  it("is not live a minute before tip-off", () => {
    expect(isLiveAt({ played: false, date }, tip - 60_000)).toBe(false);
  });

  it("is live exactly at tip-off", () => {
    expect(isLiveAt({ played: false, date }, tip)).toBe(true);
  });

  it("is live just under 3 h after tip-off and not at 3 h", () => {
    expect(isLiveAt({ played: false, date }, tip + LIVE_WINDOW_MS - 1)).toBe(true);
    expect(isLiveAt({ played: false, date }, tip + LIVE_WINDOW_MS)).toBe(false);
  });

  it("is never live once played", () => {
    expect(isLiveAt({ played: true, date }, tip + 60_000)).toBe(false);
  });
});

describe("liveStatus (game page header)", () => {
  const game = { played: false, date, homeScore: 0, awayScore: 0 };

  it("is null 1 ms before tip-off and live exactly at tip-off", () => {
    expect(liveStatus(game, tip - 1)).toBeNull();
    expect(liveStatus(game, tip)).toEqual({ score: null });
  });

  it("is live 1 ms before 3 h and null at 3 h (scheduled view again)", () => {
    expect(liveStatus(game, tip + LIVE_WINDOW_MS - 1)).toEqual({ score: null });
    expect(liveStatus(game, tip + LIVE_WINDOW_MS)).toBeNull();
  });

  it("is null once played, even inside the window", () => {
    expect(
      liveStatus({ ...game, played: true, homeScore: 88, awayScore: 80 }, tip + 60_000),
    ).toBeNull();
  });

  it("carries the score the sync stored", () => {
    expect(
      liveStatus({ ...game, homeScore: 41, awayScore: 38 }, tip + 3_600_000),
    ).toEqual({
      score: [41, 38],
    });
  });
});

describe("syncedScore", () => {
  it("is null before a sync stored any points", () => {
    expect(syncedScore({ homeScore: 0, awayScore: 0 })).toBeNull();
    expect(syncedScore({ homeScore: 41, awayScore: 38 })).toEqual([41, 38]);
  });
});
