import { describe, expect, it } from "vitest";

import {
  describeHeader,
  fileStamp,
  hasEndGame,
  nextStep,
  parseHeader,
  parsePlayed,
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

describe("nextStep", () => {
  const MIN = 60_000;
  const base = {
    now: 0,
    startedAt: 0,
    endedAt: null,
    playedCycles: 0,
    intervalMs: MIN,
    postEndIntervalMs: 5 * MIN,
    afterEndMs: 60 * MIN,
    maxRunMs: 240 * MIN,
  };

  it("polls at the interval before the end", () => {
    expect(nextStep({ ...base, now: 90 * MIN })).toEqual({ stop: false, delayMs: MIN });
  });

  it("stops at the hard limit", () => {
    expect(nextStep({ ...base, now: 240 * MIN }).stop).toBe(true);
  });

  it("after the end waits 5 min until played, then one more cycle", () => {
    const ended = { ...base, endedAt: 100 * MIN, now: 100 * MIN };
    expect(nextStep(ended)).toEqual({ stop: false, delayMs: 5 * MIN });
    expect(nextStep({ ...ended, playedCycles: 1 })).toEqual({
      stop: false,
      delayMs: 5 * MIN,
    });
    expect(nextStep({ ...ended, playedCycles: 2 }).stop).toBe(true);
  });

  it("gives up 60 min after the end, never waiting past it", () => {
    const ended = { ...base, endedAt: 100 * MIN };
    expect(nextStep({ ...ended, now: 158 * MIN })).toEqual({
      stop: false,
      delayMs: 2 * MIN,
    });
    expect(nextStep({ ...ended, now: 160 * MIN }).stop).toBe(true);
  });

  it("--after-end 0 stops right after the end (test runs)", () => {
    expect(nextStep({ ...base, afterEndMs: 0, endedAt: 5, now: 5 }).stop).toBe(true);
  });
});
