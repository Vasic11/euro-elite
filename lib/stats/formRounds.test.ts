import { describe, expect, it } from "vitest";

import type { GameLogEntry, TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { formColumns, roundSlots, slotGameCode, type Stint } from "./formRounds";

const team = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});
const PAR = team("PAR");
const RED = team("RED");
const OLY = team("OLY");

/** Round n is played on day n of October. */
const day = (round: number) => `2026-10-${String(round).padStart(2, "0")}T18:00:00.000Z`;
const ms = (round: number) => Date.parse(day(round));

function game(round: number, home: TeamSummary, away: TeamSummary, played = true) {
  return {
    gameCode: round * 100 + home.code.charCodeAt(0),
    round,
    phase: "RS",
    date: day(round),
    played,
    home,
    away,
    homeScore: 80,
    awayScore: 70,
    homeRegulation: 80,
    awayRegulation: 70,
  } as ScheduledGame;
}

function entry(round: number, pir: number): GameLogEntry {
  return {
    gameCode: round,
    round,
    date: day(round),
    opponent: OLY,
    isHome: true,
    teamScore: 80,
    opponentScore: 70,
    won: true,
    started: true,
    minutes: 20,
    points: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    turnovers: 0,
    pir,
  };
}

const stint = (club: TeamSummary, over: Partial<Stint> = {}): Stint => ({
  role: "J",
  active: true,
  startDate: null,
  endDate: null,
  club,
  ...over,
});

/** PAR and RED both play rounds 1–5 (against OLY or each other). */
const schedule = [1, 2, 3, 4, 5].flatMap((r) => [
  game(r, PAR, OLY),
  game(r, RED, team("ZAL")),
]);

const kinds = (slots: ReturnType<typeof roundSlots>) => slots.map((s) => s.kind);

describe("roundSlots", () => {
  it("PIR 0 is a played game, not an empty round", () => {
    const slots = roundSlots([entry(1, 0), entry(2, 7)], [stint(PAR)], schedule);
    expect(slots[0]).toMatchObject({ round: 1, kind: "played" });
    expect(slots[0].kind === "played" && slots[0].game.pir).toBe(0);
  });

  it("a round his club played without him is DNP (0 seconds or not in the box score)", () => {
    const slots = roundSlots([entry(1, 5), entry(3, 9)], [stint(PAR)], schedule);
    expect(kinds(slots)).toEqual(["played", "dnp", "played", "dnp", "dnp"]);
    expect(slots[1]).toMatchObject({
      kind: "dnp",
      club: PAR,
      opponent: OLY,
      isHome: true,
    });
  });

  it("rounds before he signed are away, not DNP", () => {
    const slots = roundSlots(
      [entry(4, 10), entry(5, 12)],
      [stint(PAR, { startDate: ms(3) + 1 })],
      schedule,
    );
    expect(kinds(slots)).toEqual(["away", "away", "away", "played", "played"]);
  });

  it("a mid-season transfer: DNP only while he was with one of his clubs", () => {
    const slots = roundSlots(
      [entry(1, 4), entry(4, 8)],
      [
        stint(RED, { active: false, endDate: ms(2) + 1 }),
        stint(PAR, { startDate: ms(4) - 1 }),
      ],
      schedule,
    );
    // RED rounds 1–2, nobody in round 3, PAR from round 4.
    expect(kinds(slots)).toEqual(["played", "dnp", "away", "played", "dnp"]);
    expect(slots[1]).toMatchObject({ club: RED });
    expect(slots[4]).toMatchObject({ club: PAR });
  });

  it("an active stint's end date is the contract end, not a departure", () => {
    const slots = roundSlots([entry(1, 3)], [stint(PAR, { endDate: ms(2) })], schedule);
    expect(kinds(slots)).toEqual(["played", "dnp", "dnp", "dnp", "dnp"]);
  });

  it("ignores unplayed games and coach stints", () => {
    const future = [...schedule, game(6, PAR, OLY, false)];
    const slots = roundSlots(
      [entry(1, 3)],
      [stint(PAR), stint(RED, { role: "E" })],
      future,
    );
    expect(slots).toHaveLength(5);
  });

  it("links played and DNP columns to their game, never an away column", () => {
    const slots = roundSlots(
      [entry(4, 10)],
      [stint(PAR, { startDate: ms(3) + 1 })],
      schedule,
    );
    // round 4 played (log gameCode 4), round 5 his club's game without him
    expect(slots.map(slotGameCode)).toEqual([
      null,
      null,
      null,
      4,
      game(5, PAR, OLY).gameCode,
    ]);
  });

  it("is empty without games or stints", () => {
    expect(roundSlots([], [], schedule)).toEqual([]);
  });
});

describe("formColumns", () => {
  const slots = (kinds: ("p" | "d" | "a")[]) =>
    roundSlots(
      kinds.flatMap((k, i) => (k === "p" ? [entry(i + 1, i)] : [])),
      [stint(PAR)],
      schedule,
    ).map((s, i) => (kinds[i] === "a" ? { round: s.round, kind: "away" as const } : s));

  it("the last N games he played, with the DNPs between and after them", () => {
    const cols = formColumns(slots(["p", "p", "d", "p", "d"]), 2);
    expect(cols.map((c) => `${c.kind}${c.round}`)).toEqual([
      "played2",
      "dnp3",
      "played4",
      "dnp5",
    ]);
  });

  it("never starts on a DNP and leaves out rounds away from a club", () => {
    const cols = formColumns(slots(["a", "d", "p", "d", "p"]), 5);
    expect(cols.map((c) => `${c.kind}${c.round}`)).toEqual([
      "played3",
      "dnp4",
      "played5",
    ]);
  });

  it("is empty when he has not played", () => {
    expect(formColumns(slots(["d", "d"]), 3)).toEqual([]);
  });
});
