import { describe, expect, it } from "vitest";

import type { LivePhase } from "./liveState";
import {
  type LiveScore,
  POLL_ENDED_MS,
  featuredLiveLine,
  finalGameCodes,
  finalRefreshDelay,
  hasLiveScore,
  liveLabel,
  livePartials,
  nextPollDelay,
  periodLabel,
} from "./liveView";

const score = (patch: Partial<LiveScore>): LiveScore => ({
  gameCode: 176,
  phase: "live",
  period: 2,
  clock: "06:42",
  score: [23, 31],
  quarters: [
    [20, 25],
    [3, 6],
  ],
  ...patch,
});

describe("periodLabel", () => {
  it("names quarters and overtimes", () => {
    expect([1, 4, 5, 6, 7].map(periodLabel)).toEqual(["Q1", "Q4", "OT", "2OT", "3OT"]);
  });
});

describe("featuredLiveLine", () => {
  it("period and clock, End Qn, Halftime, Final", () => {
    const line = (patch: Partial<LiveScore>) => featuredLiveLine(score(patch));
    expect(line({ period: 4, clock: "03:06" })).toEqual({
      text: "Q4 · 03:06",
      running: true,
    });
    expect(line({ clock: null })).toEqual({ text: "Q2", running: true });
    expect(line({ phase: "break", period: 1, clock: null })).toEqual({
      text: "End Q1",
      running: true,
    });
    expect(line({ phase: "halftime", clock: null })).toEqual({
      text: "Halftime",
      running: true,
    });
    for (const phase of ["ended", "final"] as const) {
      expect(line({ phase, period: 4, clock: null })).toEqual({
        text: "Final",
        running: false,
      });
      expect(line({ phase, period: 5, clock: null }).text).toBe("Final · OT");
    }
  });
});

describe("liveLabel", () => {
  it("labels every phase", () => {
    expect(liveLabel(score({}))).toEqual({
      short: "Q2 06:42",
      long: "Q2 · 06:42",
      running: true,
    });
    expect(liveLabel(score({ clock: null }))).toMatchObject({ short: "Q2", long: "Q2" });
    expect(liveLabel(score({ period: 5, clock: "03:12" }))).toMatchObject({
      short: "OT 03:12",
    });
    expect(liveLabel(score({ phase: "break", period: 1, clock: null }))).toMatchObject({
      short: "End Q1",
      long: "End of Q1",
      running: true,
    });
    expect(liveLabel(score({ phase: "halftime", clock: null }))).toMatchObject({
      short: "HT",
      long: "Halftime",
    });
    // Ended (Header's buzzer) and final (EG) read the same.
    expect(liveLabel(score({ phase: "ended", period: 4, clock: null }))).toEqual({
      short: "FT",
      long: "Final",
      running: false,
    });
    expect(liveLabel(score({ phase: "final", period: 4, clock: null }))).toEqual({
      short: "FT",
      long: "Final",
      running: false,
    });
    expect(liveLabel(score({ phase: "final", period: 6, clock: null }))).toEqual({
      short: "2OT",
      long: "Final · 2OT",
      running: false,
    });
    expect(liveLabel(score({ phase: "unknown", period: null }))).toMatchObject({
      short: "LIVE",
    });
  });
});

describe("hasLiveScore", () => {
  it("is false before tip-off and without data", () => {
    expect(hasLiveScore(score({}))).toBe(true);
    expect(hasLiveScore(score({ phase: "pregame", score: [0, 0] }))).toBe(false);
    expect(hasLiveScore(score({ score: null }))).toBe(false);
    expect(hasLiveScore(null)).toBe(false);
  });
});

describe("livePartials", () => {
  it("returns the quarters played so far", () => {
    expect(livePartials(score({}))).toEqual({ home: [20, 3], away: [25, 6] });
  });

  it("adds one column for everything after Q4 in overtime", () => {
    const quarters: [number, number][] = [
      [20, 25],
      [18, 20],
      [13, 21],
      [21, 11],
    ];
    expect(livePartials(score({ period: 6, score: [95, 92], quarters }))).toEqual({
      home: [20, 18, 13, 21, 23],
      away: [25, 20, 21, 11, 15],
    });
  });

  it("is null before any quarter", () => {
    expect(livePartials(score({ phase: "pregame", quarters: [] }))).toBeNull();
  });
});

describe("finalRefreshDelay", () => {
  const since = Date.parse("2026-12-18T19:20:00Z");
  const min = 60_000;

  it("tries at +2, +6, +12 and +20 min after the game went final, then stops", () => {
    expect(finalRefreshDelay(since, 0, since)).toBe(2 * min);
    expect(finalRefreshDelay(since, 1, since + 2 * min)).toBe(4 * min);
    expect(finalRefreshDelay(since, 2, since + 6 * min)).toBe(6 * min);
    expect(finalRefreshDelay(since, 3, since + 12 * min)).toBe(8 * min);
    expect(finalRefreshDelay(since, 4, since + 20 * min)).toBeNull();
  });

  it("an overdue try (tab was asleep) runs at once", () => {
    expect(finalRefreshDelay(since, 1, since + 30 * min)).toBe(0);
  });
});

describe("finalGameCodes", () => {
  it("only confirmed final games the page still shows as unplayed", () => {
    const scores = [
      score({ gameCode: 180, phase: "final" }),
      score({ gameCode: 179, phase: "ended" }),
      score({ gameCode: 175, phase: "live" }),
      score({ gameCode: 172, phase: "final" }),
      score({ gameCode: 171, phase: "final" }),
    ];
    const shown = new Set([180, 179, 175, 172]);
    expect(finalGameCodes(scores, (c) => shown.has(c))).toEqual([172, 180]);
    expect(finalGameCodes(scores, () => false)).toEqual([]);
  });
});

describe("nextPollDelay", () => {
  const tip = Date.parse("2026-12-18T17:30:00Z");
  const game = { gameCode: 176, date: "2026-12-18T17:30:00Z", played: false };
  const base = {
    games: [game],
    phases: new Map<number, LivePhase>(),
    now: tip + 30 * 60_000,
    visible: true,
    random: () => 0.5,
  };

  it("polls every 30 s while a game is live and the tab is visible", () => {
    expect(nextPollDelay(base)).toBe(30_000);
    expect(nextPollDelay({ ...base, random: () => 0 })).toBe(27_000);
    expect(nextPollDelay({ ...base, random: () => 1 })).toBe(33_000);
  });

  it("does not poll in a hidden tab", () => {
    expect(nextPollDelay({ ...base, visible: false })).toBeNull();
  });

  it("does not poll before tip-off, after the live window or for a played game", () => {
    expect(nextPollDelay({ ...base, now: tip - 60_000 })).toBeNull();
    expect(nextPollDelay({ ...base, now: tip + 3 * 3_600_000 })).toBeNull();
    expect(nextPollDelay({ ...base, games: [{ ...game, played: true }] })).toBeNull();
  });

  it("force (dev fixtures) skips the clock check", () => {
    expect(nextPollDelay({ ...base, now: tip - 60_000, force: true })).toBe(30_000);
  });

  it("slows down to 2 min once every live game ended, stops when all are final", () => {
    const other = { ...game, gameCode: 179 };
    const phases = (a: LivePhase, b: LivePhase) =>
      new Map<number, LivePhase>([
        [176, a],
        [179, b],
      ]);
    const two = { ...base, games: [game, other] };
    expect(nextPollDelay({ ...two, phases: phases("ended", "live") })).toBe(30_000);
    expect(nextPollDelay({ ...two, phases: phases("ended", "final") })).toBe(
      POLL_ENDED_MS,
    );
    expect(nextPollDelay({ ...two, phases: phases("final", "final") })).toBeNull();
  });
});
