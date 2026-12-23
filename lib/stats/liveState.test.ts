import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  type LiveHeaderDto,
  liveBoxscoreSchema,
  liveHeaderSchema,
  parseLiveBody,
} from "@/lib/euroleague/schemas";

import { teamBox } from "./game";
import {
  type LiveState,
  liveBoxPlayers,
  liveState,
  mergeLiveScore,
  minutesToSeconds,
} from "./liveState";

// Raw recordings, byte for byte (see the README in each folder).
const dir = (game: number) => new URL(`../../fixtures/live/${game}/`, import.meta.url);
const raw = (game: number, file: string) =>
  readFileSync(new URL(file, dir(game)), "utf8");
const header = (game: number, moment: string) =>
  parseLiveBody(raw(game, `${moment}-header.json`), liveHeaderSchema);
const boxscore = (game: number, moment: string) =>
  parseLiveBody(raw(game, `${moment}-boxscore.json`), liveBoxscoreSchema);

type Expected = Pick<LiveState, "phase" | "period" | "clock" | "score">;

/** Every recorded moment → the state it must give (one row per README row). */
const CASES: [game: number, moment: string, expected: Expected][] = [
  [144, "01-pregame-empty", { phase: "pregame", period: null, clock: null, score: null }],
  [
    144,
    "02-live-before-tipoff",
    { phase: "pregame", period: null, clock: null, score: [0, 0] },
  ],
  [
    144,
    "03-q1-first-points",
    { phase: "live", period: 1, clock: "07:33", score: [6, 5] },
  ],
  [144, "04-break-after-q1", { phase: "break", period: 1, clock: null, score: [24, 18] }],
  [
    144,
    "05-q2-start-no-clock",
    { phase: "live", period: 2, clock: null, score: [24, 18] },
  ],
  [144, "06-halftime", { phase: "halftime", period: 2, clock: null, score: [44, 42] }],
  [
    144,
    "07-q4-clock-stopped",
    { phase: "live", period: 4, clock: "07:38", score: [73, 66] },
  ],
  [144, "08-q4-end-0009", { phase: "live", period: 4, clock: "00:09", score: [91, 85] }],
  [
    144,
    "09-after-buzzer-no-eg",
    { phase: "ended", period: 4, clock: null, score: [95, 85] },
  ],
  [144, "10-eg-not-played", { phase: "ended", period: 4, clock: null, score: [95, 85] }],
  [
    144,
    "11-final-confirmed",
    { phase: "final", period: 4, clock: null, score: [95, 85] },
  ],
  [
    176,
    "01-live-before-tipoff",
    { phase: "pregame", period: null, clock: null, score: [0, 0] },
  ],
  [176, "02-tipoff-no-clock", { phase: "live", period: 1, clock: null, score: [0, 0] }],
  [176, "03-q2-box-ahead", { phase: "live", period: 2, clock: "06:42", score: [23, 31] }],
  [176, "04-halftime", { phase: "halftime", period: 2, clock: null, score: [38, 45] }],
  [
    176,
    "05-q4-start-clock-0000",
    { phase: "live", period: 4, clock: null, score: [51, 66] },
  ],
  [176, "06-after-buzzer", { phase: "ended", period: 4, clock: null, score: [72, 77] }],
  [
    176,
    "07-played-live-true",
    { phase: "ended", period: 4, clock: null, score: [72, 77] },
  ],
  [176, "08-final", { phase: "final", period: 4, clock: null, score: [72, 77] }],
  [
    176,
    "09-q4-header-ahead",
    { phase: "live", period: 4, clock: "08:44", score: [52, 69] },
  ],
];

describe("live fixtures", () => {
  it("every recorded moment of 144 and 176 has a case", () => {
    const moments = [144, 176].flatMap((game) =>
      readdirSync(dir(game))
        .filter((f) => f.endsWith("-header.json"))
        .map((f) => `${game}/${f.replace(/-header\.json$/, "")}`),
    );
    expect(CASES.map(([game, moment]) => `${game}/${moment}`).toSorted()).toEqual(
      moments.toSorted(),
    );
  });

  it("every Header and Boxscore matches the schemas; the empty body is null", () => {
    for (const [game, moment] of CASES) {
      const empty = game === 144 && moment === "01-pregame-empty";
      expect(header(game, moment) === null).toBe(empty);
      expect(boxscore(game, moment) === null).toBe(empty);
    }
  });
});

describe("liveState on the recordings", () => {
  it.each(CASES)("%i %s", (game, moment, expected) => {
    expect(liveState(header(game, moment))).toMatchObject(expected);
  });

  it("splits the cumulative quarter scores, up to the current period", () => {
    // Box score ByQuarter of 176 at the end: 20-25, 18-20, 13-21, 21-11.
    const final = [
      [20, 25],
      [18, 20],
      [13, 21],
      [21, 11],
    ];
    expect(liveState(header(176, "08-final")).quarters).toEqual(final);
    expect(liveState(header(176, "04-halftime")).quarters).toEqual(final.slice(0, 2));
    expect(liveState(header(176, "03-q2-box-ahead")).quarters).toEqual([
      [20, 25],
      [3, 6],
    ]);
    expect(liveState(header(176, "01-live-before-tipoff")).quarters).toEqual([]);
  });

  it("the current quarter comes from the score, not the cumulative field", () => {
    // In this response ScoreQuarter2A is 26 while ScoreA is 23 (updated apart).
    const h = header(176, "03-q2-box-ahead")!;
    expect([h.ScoreQuarter2A, h.ScoreA]).toEqual([26, 23]);
    const sum = liveState(h).quarters.reduce((a, [home]) => a + home, 0);
    expect(sum).toBe(23);
  });

  it("agrees with the box score's quarters at the end", () => {
    const box = boxscore(176, "08-final")!;
    const keys = ["Quarter1", "Quarter2", "Quarter3", "Quarter4"] as const;
    const fromBox = keys.map((key) => box.ByQuarter.map((team) => team[key]));
    expect(liveState(header(176, "08-final")).quarters).toEqual(fromBox);
  });
});

/*
 * HAND-MADE, NOT VERIFIED ON REAL DATA. No recording has an overtime or a saved
 * break after Q3. These headers are real ones from 176 with fields changed to
 * what we expect: Quarter "5"… in overtime, GameTime 45:00 / 50:00 in breaks,
 * a 05:00 clock. Replace them with a real recording once we have one.
 */
describe("liveState, hand-made headers (overtime and Q3 break: assumptions)", () => {
  const base = header(176, "06-after-buzzer")!; // 72:77, GameTime 40:00, Quarter ""
  const fake = (patch: Partial<LiveHeaderDto>): LiveHeaderDto => ({ ...base, ...patch });
  const tied = { ScoreA: 77, ScoreB: 77 };

  it("break after Q3 (GameTime 30:00)", () => {
    expect(liveState(fake({ GameTime: "30:00", ScoreA: 51, ScoreB: 66 }))).toMatchObject({
      phase: "break",
      period: 3,
    });
  });

  it("a start-of-period clock of 10:00 is shown (179 started Q3 like that)", () => {
    expect(
      liveState(fake({ Quarter: "3", RemainingPartialTime: "10:00", GameTime: "20:00" })),
    ).toMatchObject({ phase: "live", period: 3, clock: "10:00" });
  });

  it("tied at 40:00 → break before overtime", () => {
    expect(liveState(fake(tied))).toMatchObject({ phase: "break", period: 4 });
  });

  it("first overtime is period 5, no clock at its start", () => {
    expect(
      liveState(
        fake({ ...tied, Quarter: "5", RemainingPartialTime: "05:00", GameTime: "40:00" }),
      ),
    ).toMatchObject({ phase: "live", period: 5, clock: "05:00" });
    expect(
      liveState(
        fake({ ...tied, Quarter: "5", RemainingPartialTime: "00:00", GameTime: "40:00" }),
      ),
    ).toMatchObject({ phase: "live", period: 5, clock: null });
    expect(
      liveState(
        fake({
          ScoreA: 80,
          ScoreB: 79,
          Quarter: "5",
          RemainingPartialTime: "03:12",
          GameTime: "41:00",
        }),
      ),
    ).toMatchObject({ phase: "live", period: 5, clock: "03:12", score: [80, 79] });
  });

  it("final after overtime: Q4 comes from the cumulative field, without OT points", () => {
    // Cumulative Q4 of the base header is 72:77; the final score adds two overtimes.
    const regulation = [
      [20, 25],
      [18, 20],
      [13, 21],
      [21, 11],
    ];
    const after = { ScoreA: 95, ScoreB: 92, GameTime: "50:00" };
    expect(liveState(fake({ ...after, Live: false })).quarters).toEqual(regulation);
    expect(liveState(fake(after)).quarters).toEqual(regulation);
  });

  it("tied at 45:00 → break before a second overtime", () => {
    expect(liveState(fake({ ScoreA: 85, ScoreB: 85, GameTime: "45:00" }))).toMatchObject({
      phase: "break",
      period: 5,
    });
  });

  it("not tied at 50:00 → ended after two overtimes, then final", () => {
    const after = { ScoreA: 95, ScoreB: 92, GameTime: "50:00" };
    expect(liveState(fake(after))).toMatchObject({
      phase: "ended",
      period: 6,
      score: [95, 92],
    });
    expect(liveState(fake({ ...after, Live: false }))).toMatchObject({
      phase: "final",
      period: 6,
    });
  });

  it("quarters stay the four regulation quarters in overtime", () => {
    expect(
      liveState(fake({ ScoreA: 85, ScoreB: 85, GameTime: "45:00" })).quarters,
    ).toHaveLength(4);
  });

  it("anything never recorded is unknown, with the score", () => {
    expect(liveState(fake({ GameTime: "37:00" }))).toMatchObject({
      phase: "unknown",
      score: [72, 77],
    });
    expect(liveState(fake({ Quarter: "x" }))).toMatchObject({ phase: "unknown" });
  });
});

describe("minutesToSeconds", () => {
  it("reads mm:ss, DNP and null", () => {
    expect(minutesToSeconds("17:28")).toBe(1048);
    expect(minutesToSeconds("200:00")).toBe(12000);
    expect(minutesToSeconds("DNP")).toBe(0);
    expect(minutesToSeconds(null)).toBe(0);
  });
});

describe("mergeLiveScore: the higher of Header and box score, per team", () => {
  const merged = (moment: string) =>
    mergeLiveScore(liveState(header(176, moment)), boxscore(176, moment));

  it("Header ahead (176/09: Header 52:69, box 52:66) keeps Header's score", () => {
    expect(boxscore(176, "09-q4-header-ahead")!.Stats.map((t) => t.totr.Points)).toEqual([
      52, 66,
    ]);
    const state = merged("09-q4-header-ahead");
    expect(state).toEqual(liveState(header(176, "09-q4-header-ahead")));
    expect(state).toMatchObject({ score: [52, 69], period: 4, clock: "08:44" });
  });

  it("box ahead (176/03: Header 23:31, box 26:31) raises the home score and its quarter", () => {
    const state = merged("03-q2-box-ahead");
    expect(state).toMatchObject({
      phase: "live",
      period: 2,
      clock: "06:42",
      score: [26, 31],
    });
    expect(state.quarters).toEqual([
      [20, 25],
      [6, 6],
    ]);
    const sum = state.quarters.reduce((a, [home]) => a + home, 0);
    expect(sum).toBe(26);
  });

  it("equal totals or no box change nothing", () => {
    const halftime = liveState(header(176, "04-halftime"));
    expect(mergeLiveScore(halftime, boxscore(176, "04-halftime"))).toBe(halftime);
    expect(mergeLiveScore(halftime, null)).toBe(halftime);
    const pregame = liveState(null);
    expect(mergeLiveScore(pregame, boxscore(176, "03-q2-box-ahead"))).toBe(pregame);
  });
});

describe("liveBoxPlayers", () => {
  it("maps every player, home team first, with trimmed codes", () => {
    const players = liveBoxPlayers(boxscore(176, "08-final")!);
    expect(players).toHaveLength(24);
    expect(players.filter((p) => p.isHome)).toHaveLength(12);
    expect(players[0]).toMatchObject({ isHome: true, line: { teamCode: "IST" } });
    expect(players.at(-1)).toMatchObject({ isHome: false, line: { teamCode: "MIL" } });
    for (const p of players) expect(p.personCode).toMatch(/^\d{6}$/);
  });

  it("player points add up to the team total", () => {
    for (const moment of ["03-q2-box-ahead", "08-final"]) {
      const box = boxscore(176, moment)!;
      const players = liveBoxPlayers(box);
      for (const [index, team] of box.Stats.entries()) {
        const sum = players
          .filter((p) => p.isHome === (index === 0))
          .reduce((total, p) => total + p.line.points, 0);
        expect(sum).toBe(team.totr.Points);
      }
    }
  });

  it("can be ahead of Header: the two are cached apart", () => {
    const box = boxscore(176, "03-q2-box-ahead")!;
    expect(box.Stats.map((t) => t.totr.Points)).toEqual([26, 31]);
    expect(liveState(header(176, "03-q2-box-ahead")).score).toEqual([23, 31]);
  });

  it("knows who is on the court: five per team during play", () => {
    const players = liveBoxPlayers(boxscore(176, "03-q2-box-ahead")!);
    expect(players.filter((p) => p.isHome && p.onCourt)).toHaveLength(5);
    expect(players.filter((p) => !p.isHome && p.onCourt)).toHaveLength(5);
  });

  it("nobody on the court is listed as did not play, even without minutes", () => {
    const players = liveBoxPlayers(boxscore(176, "03-q2-box-ahead")!);
    const onCourt = players.filter((p) => p.onCourt);
    // Kai Jones just came in: on the court, minutes still "DNP".
    expect(onCourt.filter((p) => p.line.seconds === 0)).toHaveLength(1);
    const codes = new Set(onCourt.map((p) => p.personCode));
    for (const isHome of [true, false]) {
      const box = teamBox(players, isHome, codes);
      expect(box.dnp.filter((p) => codes.has(p.personCode))).toEqual([]);
      expect(box.played.filter((p) => codes.has(p.personCode))).toHaveLength(5);
    }
  });

  it("matches the final v3 box score except technical/flagrant fouls", () => {
    type V3Stats = Record<string, number | boolean | null>;
    type V3 = Record<
      "local" | "road",
      { players: { player: { person: { code: string } }; stats: V3Stats }[] }
    >;
    const v3 = JSON.parse(raw(176, "07-played-live-true-stats-v3.json")) as V3;
    const byCode = new Map(
      [...v3.local.players, ...v3.road.players].map((p) => [
        p.player.person.code,
        p.stats,
      ]),
    );
    const v3Key = {
      seconds: "timePlayed",
      points: "points",
      twoMade: "fieldGoalsMade2",
      twoAttempted: "fieldGoalsAttempted2",
      threeMade: "fieldGoalsMade3",
      threeAttempted: "fieldGoalsAttempted3",
      ftMade: "freeThrowsMade",
      ftAttempted: "freeThrowsAttempted",
      offRebounds: "offensiveRebounds",
      defRebounds: "defensiveRebounds",
      rebounds: "totalRebounds",
      assists: "assistances",
      steals: "steals",
      turnovers: "turnovers",
      blocks: "blocksFavour",
      blocksAgainst: "blocksAgainst",
      foulsCommitted: "foulsCommited",
      foulsDrawn: "foulsReceived",
      plusMinus: "plusMinus",
      pir: "valuation",
      started: "startFive",
    } as const;

    const diffs: string[] = [];
    for (const { personCode, line } of liveBoxPlayers(boxscore(176, "08-final")!)) {
      const stats = byCode.get(personCode);
      expect(stats, personCode).toBeDefined();
      for (const [ours, theirs] of Object.entries(v3Key)) {
        const a = line[ours as keyof typeof v3Key];
        const b = stats![theirs];
        if (a !== b) diffs.push(`${personCode} ${ours} ${String(a)}→${String(b)}`);
      }
    }
    // Each of the four had a technical (CMT1) or flagrant (CMU_FL) foul in PBP.
    expect(diffs.toSorted()).toEqual(
      [
        "013667 foulsCommitted 2→3",
        "013667 pir 16→15",
        "013385 foulsCommitted 3→4",
        "013385 pir 2→1",
        "011078 foulsCommitted 0→1",
        "011078 pir 7→6",
        "014783 foulsCommitted 1→2",
        "014783 pir 1→0",
      ].toSorted(),
    );
  });
});
