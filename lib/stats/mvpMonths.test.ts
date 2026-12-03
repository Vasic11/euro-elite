import { describe, expect, it } from "vitest";

import {
  MVP_MONTHS,
  currentMvpMonth,
  earlyNote,
  findMvpMonth,
  monthStatus,
  monthForRound,
  monthProgress,
} from "./mvpMonths";

/** Ten games per round, the first `playedRounds` rounds fully played. */
function schedule(
  playedRounds: number,
  partialRound?: { round: number; played: number },
) {
  const games = [];
  for (let round = 1; round <= 38; round++) {
    for (let i = 0; i < 10; i++) {
      const played =
        round <= playedRounds ||
        (partialRound?.round === round && i < partialRound.played);
      games.push({ round, phase: "RS", played });
    }
  }
  return games;
}

describe("MVP_MONTHS", () => {
  it("covers regular-season rounds 1-38 with no gap or overlap", () => {
    let expected = 1;
    for (const m of MVP_MONTHS) {
      expect(m.firstRound).toBe(expected);
      expect(m.lastRound).toBeGreaterThanOrEqual(m.firstRound);
      expected = m.lastRound + 1;
    }
    expect(expected - 1).toBe(38);
  });

  it("has unique keys", () => {
    expect(new Set(MVP_MONTHS.map((m) => m.key)).size).toBe(MVP_MONTHS.length);
  });

  it("follows the league's announced months", () => {
    expect(findMvpMonth("2026-10")).toMatchObject({ firstRound: 1, lastRound: 9 });
    expect(findMvpMonth("2026-11")).toMatchObject({ firstRound: 10, lastRound: 14 });
    expect(findMvpMonth("2026-13")).toBeNull();
  });
});

describe("monthForRound", () => {
  it("puts rounds played in September into October", () => {
    expect(monthForRound(1)?.key).toBe("2026-10");
    expect(monthForRound(9)?.key).toBe("2026-10");
    expect(monthForRound(10)?.key).toBe("2026-11");
    expect(monthForRound(15)?.key).toBe("2026-12");
  });

  it("returns null outside the regular season", () => {
    expect(monthForRound(0)).toBeNull();
    expect(monthForRound(39)).toBeNull();
  });
});

describe("monthProgress", () => {
  const december = findMvpMonth("2026-12")!;

  it("counts nothing before the month starts", () => {
    expect(monthProgress(december, schedule(14))).toEqual({
      started: 0,
      complete: 0,
      total: 6,
    });
  });

  it("counts a round in progress as started, not complete", () => {
    expect(monthProgress(december, schedule(14, { round: 15, played: 4 }))).toEqual({
      started: 1,
      complete: 0,
      total: 6,
    });
  });

  it("ignores playoff games with the same round number", () => {
    const games = [...schedule(14), { round: 15, phase: "PO", played: true }];
    expect(monthProgress(december, games).started).toBe(0);
  });
});

describe("monthStatus / earlyNote", () => {
  const december = findMvpMonth("2026-12")!;

  it("says when a month starts, how far it is, and when it is final", () => {
    expect(monthStatus(december, monthProgress(december, schedule(14)))).toBe(
      "Starts with round 15",
    );
    expect(monthStatus(december, monthProgress(december, schedule(16)))).toBe(
      "2 of 6 rounds so far (15–20)",
    );
    expect(monthStatus(december, monthProgress(december, schedule(20)))).toBe(
      "Rounds 15–20, final",
    );
  });

  it("warns only in the first two rounds of a month", () => {
    const progress = (played: number) => monthProgress(december, schedule(played));
    expect(earlyNote(progress(14))).toBeNull();
    expect(earlyNote(progress(15))).toMatch(/one round/);
    expect(earlyNote(progress(16))).toMatch(/two rounds/);
    expect(earlyNote(progress(17))).toBeNull();
  });
});

describe("currentMvpMonth", () => {
  it("is the first month before the season", () => {
    expect(currentMvpMonth(schedule(0)).key).toBe("2026-10");
  });

  it("stays on the finished month until the next one has a played game", () => {
    expect(currentMvpMonth(schedule(14)).key).toBe("2026-11");
    expect(currentMvpMonth(schedule(14, { round: 15, played: 1 })).key).toBe("2026-12");
  });
});
