import { describe, expect, it } from "vitest";

import type { LivePhase } from "./liveState";
import {
  HOLD_OLDER_MS,
  LIVE_STARTING_MS,
  type LiveScore,
  POLL_ENDED_MS,
  featuredLiveLine,
  finalGameCodes,
  finalRefreshDelay,
  hasLiveScore,
  liveAvailability,
  liveLabel,
  liveNowCount,
  livePartials,
  newerSnapshot,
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
    expect([1, 4, 5, 6, 7].map(periodLabel)).toEqual(["1st", "4th", "OT", "2OT", "3OT"]);
  });
});

describe("featuredLiveLine", () => {
  it("period and clock, End of a quarter, Halftime, Final", () => {
    const line = (patch: Partial<LiveScore>) => featuredLiveLine(score(patch));
    expect(line({ period: 4, clock: "03:06" })).toEqual({
      text: "4th · 03:06",
      running: true,
    });
    expect(line({ clock: null })).toEqual({ text: "2nd", running: true });
    expect(line({ phase: "break", period: 1, clock: null })).toEqual({
      text: "End 1st",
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
      short: "2nd 06:42",
      long: "2nd · 06:42",
      running: true,
    });
    expect(liveLabel(score({ clock: null }))).toMatchObject({
      short: "2nd",
      long: "2nd",
    });
    expect(liveLabel(score({ period: 5, clock: "03:12" }))).toMatchObject({
      short: "OT 03:12",
    });
    expect(liveLabel(score({ phase: "break", period: 1, clock: null }))).toMatchObject({
      short: "End 1st",
      long: "End of 1st",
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

describe("liveAvailability", () => {
  const late = LIVE_STARTING_MS;
  it("shows the score whenever there is one", () => {
    for (const answer of ["none", "slow", "failed", "ok", "not-live"] as const) {
      expect(liveAvailability(score({}), answer, late)).toBe("score");
    }
  });

  it("waits for the first answer, then says there is none", () => {
    expect(liveAvailability(null, "none", late)).toBe("loading");
    for (const answer of ["slow", "failed", "off"] as const) {
      expect(liveAvailability(null, answer, 0)).toBe("unavailable");
    }
  });

  it("is starting while the API says pregame, or right after tip-off without the game", () => {
    const pregame = score({ phase: "pregame", period: null, clock: null, score: [0, 0] });
    expect(liveAvailability(pregame, "ok", 10 * late)).toBe("starting");
    for (const answer of ["ok", "not-live"] as const) {
      expect(liveAvailability(null, answer, late - 1)).toBe("starting");
      expect(liveAvailability(null, answer, late)).toBe("unavailable");
    }
  });
});

describe("liveNowCount", () => {
  it("counts play and breaks, not games before tip-off or over", () => {
    const phases: LivePhase[] = [
      "live",
      "break",
      "halftime",
      "unknown",
      "pregame",
      "ended",
      "final",
    ];
    expect(liveNowCount(phases.map((phase) => score({ phase })))).toBe(4);
    expect(liveNowCount([])).toBe(0);
  });
});

describe("newerSnapshot", () => {
  const now = 1_000_000;
  const accepts = (prev: Partial<LiveScore>, next: Partial<LiveScore>) =>
    newerSnapshot(score(prev), score(next), null, now).accept;

  it("takes the first state and every later one", () => {
    expect(newerSnapshot(null, score({}), null, now).accept).toBe(true);
    expect(accepts({}, {})).toBe(true);
    expect(accepts({}, { clock: "06:12" })).toBe(true);
    expect(accepts({}, { score: [26, 31] })).toBe(true);
    // The whole game in order: every step is later than the one before.
    const steps: Partial<LiveScore>[] = [
      { period: 1, clock: null },
      { period: 1, clock: "10:00" },
      { period: 1, clock: "00:01" },
      { phase: "break", period: 1, clock: null },
      { period: 2, clock: null },
      { phase: "halftime", period: 2, clock: null },
      { period: 4, clock: "00:01" },
      { phase: "ended", period: 4, clock: null },
      { period: 5, clock: "05:00" },
      { phase: "ended", period: 5, clock: null },
      { phase: "final", period: 5, clock: null },
    ];
    for (let i = 1; i < steps.length; i++) {
      expect(accepts(steps[i - 1], steps[i])).toBe(true);
      expect(accepts(steps[i], steps[i - 1])).toBe(false);
    }
  });

  it("refuses more time left in the same period and fewer points", () => {
    expect(accepts({}, { clock: "07:10" })).toBe(false);
    expect(accepts({}, { score: [20, 31] })).toBe(false);
    expect(accepts({}, { clock: "06:12", score: [20, 31] })).toBe(false);
  });

  it("never goes from a score back to before the game", () => {
    const pregame = score({ phase: "pregame", period: null, clock: null, score: [0, 0] });
    expect(newerSnapshot(score({}), pregame, now - HOLD_OLDER_MS, now).accept).toBe(
      false,
    );
  });

  it("gives in once the server insists for a minute (a basket taken back)", () => {
    const next = score({ score: [21, 31] });
    const first = newerSnapshot(score({}), next, null, now);
    expect(first).toEqual({ accept: false, heldSince: now });
    const second = newerSnapshot(score({}), next, first.heldSince, now + 30_000);
    expect(second).toEqual({ accept: false, heldSince: now });
    expect(newerSnapshot(score({}), next, now, now + HOLD_OLDER_MS)).toEqual({
      accept: true,
      heldSince: null,
    });
    // A newer answer in between starts the minute again.
    expect(newerSnapshot(score({}), score({ clock: "06:00" }), now, now + 1)).toEqual({
      accept: true,
      heldSince: null,
    });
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
