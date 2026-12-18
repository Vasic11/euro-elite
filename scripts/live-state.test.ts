import { describe, expect, it } from "vitest";

import {
  describeHeader,
  fileStamp,
  formatBytes,
  hasEndGame,
  maxAgeMs,
  nextStep,
  parseHeader,
  parsePlayed,
  parseStart,
  politeDelay,
  retryAfterMs,
  sleepGap,
  waitBeforeStart,
} from "./live-state.mjs";

// Trimmed real Header of game 139 (E2026, MAD-ZAL) after the final whistle.
const HEADER_139 = JSON.stringify({
  Live: false,
  CodeTeamA: "MAD",
  CodeTeamB: "ZAL",
  ScoreA: "108",
  ScoreB: "93",
  GameTime: "40:00",
  RemainingPartialTime: "00:00",
  Quarter: "",
});

describe("parseHeader", () => {
  it("reads the state, scores are strings in the API", () => {
    expect(parseHeader(HEADER_139)).toEqual({
      live: false,
      quarter: "",
      clock: "00:00",
      teamA: "MAD",
      teamB: "ZAL",
      scoreA: 108,
      scoreB: 93,
    });
  });

  it("returns null for the empty pre-game body", () => {
    expect(parseHeader("")).toBeNull();
    expect(parseHeader("<html>")).toBeNull();
  });
});

describe("hasEndGame", () => {
  const pbp = (playtypes: string[]) =>
    JSON.stringify({
      FirstQuarter: [{ PLAYTYPE: "BP" }],
      ForthQuarter: playtypes.map((PLAYTYPE) => ({ PLAYTYPE })),
      ExtraTime: [],
    });

  it("finds the EG event", () => {
    expect(hasEndGame(pbp(["2FGM", "EP", "EG"]))).toBe(true);
    expect(hasEndGame(pbp(["2FGM", "EP"]))).toBe(false);
    expect(hasEndGame("")).toBe(false);
  });
});

describe("parsePlayed", () => {
  it("reads played or null", () => {
    expect(parsePlayed('{"played":true,"gameStatus":"Confirmed"}')).toBe(true);
    expect(parsePlayed('{"played":false}')).toBe(false);
    expect(parsePlayed("")).toBeNull();
  });
});

describe("describeHeader", () => {
  it("formats one log line", () => {
    expect(describeHeader(parseHeader(HEADER_139))).toBe(
      "not live 00:00  MAD 108 - 93 ZAL",
    );
    expect(describeHeader(null)).toBe("no header (pre-game or empty)");
  });
});

describe("fileStamp", () => {
  it("has no colons (Windows file names)", () => {
    expect(fileStamp(new Date("2026-12-03T17:45:12.345Z"))).toBe("20261203T174512Z");
  });
});

describe("describeHeader quarters", () => {
  it("shows Q1-Q4 and OT", () => {
    const at = (Quarter: string) =>
      describeHeader(
        parseHeader(JSON.stringify({ ...JSON.parse(HEADER_139), Live: true, Quarter })),
      );
    expect(at("2")).toBe("live Q2 00:00  MAD 108 - 93 ZAL");
    expect(at("5")).toBe("live OT1 00:00  MAD 108 - 93 ZAL");
  });
});

describe("parseStart", () => {
  it("reads utcDate, with or without Z", () => {
    const ms = Date.parse("2026-12-18T17:30:00Z");
    expect(parseStart('{"utcDate":"2026-12-18T17:30:00Z"}')).toBe(ms);
    expect(parseStart('{"utcDate":"2026-12-18T17:30:00"}')).toBe(ms);
    expect(parseStart("{}")).toBeNull();
    expect(parseStart("")).toBeNull();
  });
});

describe("waitBeforeStart", () => {
  const MIN = 60_000;
  it("waits until lead time before tip-off, never negative", () => {
    expect(waitBeforeStart({ now: 0, startMs: 60 * MIN, leadMs: 10 * MIN })).toBe(
      50 * MIN,
    );
    expect(waitBeforeStart({ now: 55 * MIN, startMs: 60 * MIN, leadMs: 10 * MIN })).toBe(
      0,
    );
    expect(waitBeforeStart({ now: 0, startMs: null, leadMs: 10 * MIN })).toBe(0);
  });
});

describe("cache headers", () => {
  it("reads max-age", () => {
    expect(maxAgeMs("public, max-age=60")).toBe(60_000);
    expect(maxAgeMs("no-cache")).toBeNull();
    expect(maxAgeMs(null)).toBeNull();
  });

  it("reads Retry-After as seconds or a date", () => {
    const now = Date.parse("2026-12-18T17:00:00Z");
    expect(retryAfterMs("120", now)).toBe(120_000);
    expect(retryAfterMs("Fri, 18 Dec 2026 17:05:00 GMT", now)).toBe(300_000);
    expect(retryAfterMs("", now)).toBeNull();
  });
});

describe("politeDelay", () => {
  const base = { intervalMs: 60_000, now: 0 };
  it("uses the interval when the API allows it", () => {
    expect(
      politeDelay({ ...base, responses: [{ status: 200, cacheControl: "max-age=30" }] }),
    ).toEqual({ delayMs: 60_000, rateLimited: false });
  });

  it("waits for a longer max-age or Retry-After", () => {
    expect(
      politeDelay({ ...base, responses: [{ status: 200, cacheControl: "max-age=90" }] })
        .delayMs,
    ).toBe(90_000);
    expect(
      politeDelay({ ...base, responses: [{ cacheControl: "public, max-age=7200" }] })
        .delayMs,
    ).toBe(300_000);
    expect(
      politeDelay({ ...base, responses: [{ status: 503, retryAfter: "75" }] }).delayMs,
    ).toBe(75_000);
  });

  it("pauses at least 2 min on 429", () => {
    expect(politeDelay({ ...base, responses: [{ status: 429 }] })).toEqual({
      delayMs: 120_000,
      rateLimited: true,
    });
    expect(
      politeDelay({ ...base, responses: [{ status: 429, retryAfter: "600" }] }).delayMs,
    ).toBe(600_000);
  });
});

describe("sleepGap", () => {
  it("flags a wake-up much later than planned", () => {
    expect(sleepGap({ plannedMs: 60_000, actualMs: 75_000 })).toBeNull();
    expect(sleepGap({ plannedMs: 60_000, actualMs: 900_000 })).toBe(840_000);
  });
});

describe("formatBytes", () => {
  it("formats sizes", () => {
    expect(formatBytes(980)).toBe("980 B");
    expect(formatBytes(412 * 1024)).toBe("412 KB");
    expect(formatBytes(1.4 * 1024 * 1024)).toBe("1.4 MB");
  });
});

describe("nextStep", () => {
  const MIN = 60_000;
  const base = {
    now: 0,
    startedAt: 0,
    endedAt: null,
    overAtStart: false,
    delayMs: MIN,
    afterEndMs: 15 * MIN,
    maxRunMs: 240 * MIN,
  };

  it("polls at the given delay before the end", () => {
    expect(nextStep({ ...base, now: 90 * MIN })).toEqual({ stop: false, delayMs: MIN });
  });

  it("stops at the hard limit", () => {
    expect(nextStep({ ...base, now: 240 * MIN }).stop).toBe(true);
  });

  it("keeps polling 15 min after the end, never waiting past it", () => {
    const ended = { ...base, endedAt: 100 * MIN };
    expect(nextStep({ ...ended, now: 100 * MIN })).toEqual({ stop: false, delayMs: MIN });
    expect(nextStep({ ...ended, now: 114.5 * MIN })).toEqual({
      stop: false,
      delayMs: 0.5 * MIN,
    });
    expect(nextStep({ ...ended, now: 115 * MIN })).toEqual({
      stop: true,
      reason: "time after end reached",
    });
  });

  it("stops at once when the game was already over", () => {
    expect(nextStep({ ...base, overAtStart: true, endedAt: 0 })).toEqual({
      stop: true,
      reason: "game already over",
    });
  });
});
