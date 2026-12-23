import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  parseLiveBody,
  playByPlaySchema,
  type PlayByPlayDto,
  pointsSchema,
  syncBoxScoreResponseSchema,
} from "@/lib/euroleague/schemas";
import { boxScoreRows } from "@/lib/sync/rows";

import { checkGame, startersOf } from "./check";
import { decodePlays, encodePlays } from "./encode";
import { courtStints, lineupStats } from "./lineups";
import { KNOWN_PLAY_TYPES, parsePlays, type Play } from "./parse";
import { CLUTCH_PERIOD, playerPeriods, sumPeriods } from "./periods";
import { parseShots, shotArea } from "./shots";
import { timeline } from "./timeline";

// Raw recordings, byte for byte (see the README in each folder).
const raw = (path: string) =>
  readFileSync(new URL(`../../../fixtures/${path}`, import.meta.url), "utf8");

function load(gameCode: number, prefix: string, finalScore: [number, number]) {
  const pbp = parseLiveBody(raw(`${prefix}playbyplay.json`), playByPlaySchema)!;
  const points = parseLiveBody(raw(`${prefix}points.json`), pointsSchema)!;
  const stats = syncBoxScoreResponseSchema.parse(
    JSON.parse(raw(`${prefix}stats-v3.json`)),
  );
  const game = parsePlays(pbp);
  const box = boxScoreRows(
    "E2026",
    { gameCode, homeClubCode: game.homeClub, awayClubCode: game.awayClub },
    stats,
  ).stats;
  const stints = courtStints(game.plays, startersOf(box));
  return {
    points,
    game,
    box,
    stints,
    shots: parseShots(points, game.plays),
    periods: playerPeriods(game.plays, stints),
    finalScore: { home: finalScore[0], away: finalScore[1] },
  };
}

const g144 = load(144, "live/144/11-final-confirmed-", [95, 85]);
const g176 = load(176, "pbp/176/", [72, 77]);
const g112 = load(112, "pbp/112/", [117, 114]);
const games = [
  ["144", g144],
  ["176", g176],
  ["112 (overtime)", g112],
] as const;

/** Points per period, home first. */
function quarterScores(plays: Play[]) {
  const ends = new Map(plays.map((p) => [p.period, [p.home, p.away]]));
  let before = [0, 0];
  return [...ends.values()].map((end) => {
    const quarter = [end[0] - before[0], end[1] - before[1]];
    before = end;
    return quarter;
  });
}

describe.each(games)("recorded game %s", (_, g) => {
  it("agrees with the final score and the box score", () => {
    expect(checkGame(g)).toEqual({
      complete: true,
      scoreOk: true,
      flowOk: true,
      lineupsOk: true,
      shotsOk: true,
      issues: [],
    });
    expect(g.box).toHaveLength(24);
  });

  it("covers every second of every period with five on each side", () => {
    const seconds = new Map<number, number>();
    for (const s of g.stints) {
      expect([s.home.length, s.away.length]).toEqual([5, 5]);
      seconds.set(s.period, (seconds.get(s.period) ?? 0) + s.seconds);
    }
    const expected = [600, 600, 600, 600, 300].slice(0, seconds.size);
    expect([...seconds.values()]).toEqual(expected);
  });

  it("sums player periods to the box score, clutch left out", () => {
    for (const row of g.box) {
      const lines = g.periods.filter((l) => l.person === row.personCode);
      const total = sumPeriods(lines);
      expect(total).toMatchObject({
        points: row.points,
        fg2Made: row.fg2Made,
        fg2Att: row.fg2Att,
        fg3Made: row.fg3Made,
        fg3Att: row.fg3Att,
        ftMade: row.ftMade,
        ftAtt: row.ftAtt,
        reb: row.reb,
        ast: row.ast,
        tov: row.tov,
        plusMinus: row.plusMinus,
      });
      expect(sumPeriods(lines.filter((l) => l.period !== CLUTCH_PERIOD))).toEqual(total);
    }
  });

  it("has a position for every field goal and no free throws", () => {
    const fieldGoals = g.points.Rows.filter((r) => r.ID_ACTION !== "FTM");
    expect(g.shots.shots).toHaveLength(fieldGoals.length);
    expect(g.shots.shots.some((s) => s.x === -1 && s.y === -1)).toBe(false);
    // The arc is outside the lane: a three "in the paint" would mean wrong axes.
    const threes = g.shots.shots.filter((s) => s.points === 3);
    expect(threes.some((s) => shotArea({ ...s, points: 2 }) === "paint")).toBe(false);
  });

  it("survives encode and decode", () => {
    const stored = JSON.stringify(encodePlays(g.game.plays));
    expect(decodePlays(JSON.parse(stored))).toEqual(g.game.plays);
    expect(stored.length).toBeLessThan(20_000);
  });
});

it("splits the score by quarter", () => {
  expect(quarterScores(g144.game.plays)).toEqual([
    [24, 18],
    [20, 24],
    [27, 19],
    [24, 24],
  ]);
});

describe("seconds against the box score", () => {
  const differences = (g: typeof g144) =>
    g.box
      .map((row) => {
        const lines = g.periods.filter((l) => l.person === row.personCode);
        return [row.personCode, sumPeriods(lines).seconds - row.seconds] as const;
      })
      .filter(([, diff]) => diff !== 0)
      .sort(([a], [b]) => a.localeCompare(b));

  it("are equal without overtime", () => {
    expect(differences(g144)).toEqual([]);
    expect(differences(g176)).toEqual([]);
  });

  it("differ by a minute for players substituted right before overtime", () => {
    // The three who came in at 05:00 have a minute less in the official box
    // score, the three who went out have a minute more.
    expect(differences(g112)).toEqual([
      ["000898", -60],
      ["002676", -60],
      ["007519", -60],
      ["011987", 60],
      ["012720", 60],
      ["013290", 60],
    ]);
  });
});

describe("clutch", () => {
  const clutch = (g: typeof g144) => {
    const stints = g.stints.filter((s) => s.clutch);
    const sum = (key: "seconds" | "homePoints" | "awayPoints") =>
      stints.reduce((total, s) => total + s[key], 0);
    return [sum("seconds"), sum("homePoints"), sum("awayPoints")];
  };

  it("counts only time and points within five points late in the game", () => {
    expect(clutch(g144)).toEqual([33, 1, 0]);
    expect(clutch(g176)).toEqual([60, 2, 7]);
    expect(clutch(g112)).toEqual([583, 27, 25]);
  });

  it("gives five players per team the clutch seconds", () => {
    for (const [, g] of games) {
      const lines = g.periods.filter((l) => l.period === CLUTCH_PERIOD);
      const seconds = lines.reduce((total, l) => total + l.seconds, 0);
      const points = lines.reduce((total, l) => total + l.points, 0);
      const [expected, home, away] = clutch(g);
      expect(seconds).toBe(10 * expected);
      expect(points).toBe(home + away);
    }
  });
});

describe("lineups", () => {
  it("adds up five-man lineups to the whole game", () => {
    const lineups = lineupStats(g176.stints, 0, 5);
    expect(lineups.reduce((total, l) => total + l.seconds, 0)).toBe(2400);
    expect(lineups.reduce((total, l) => total + l.plusMinus, 0)).toBe(-5);
    expect(lineups[0].seconds).toBeGreaterThanOrEqual(lineups[1].seconds);
  });

  it("counts each of the ten pairs of a lineup", () => {
    const pairs = lineupStats(g176.stints, 1, 2);
    expect(pairs.reduce((total, p) => total + p.seconds, 0)).toBe(10 * 2400);
    expect(pairs.reduce((total, p) => total + p.plusMinus, 0)).toBe(10 * 5);
  });
});

describe("a recording before the end", () => {
  it("is not complete", () => {
    const dto = parseLiveBody(
      raw("live/144/09-after-buzzer-no-eg-playbyplay.json"),
      playByPlaySchema,
    )!;
    const game = parsePlays(dto);
    const check = checkGame({ ...g144, game });
    expect(check.complete).toBe(false);
  });

  it("is null for the empty body before tip-off", () => {
    expect(
      parseLiveBody(raw("live/144/01-pregame-empty-points.json"), pointsSchema),
    ).toBe(null);
  });
});

// Hand-made plays for what the recordings do not show or show only once.
type RawPlay = NonNullable<PlayByPlayDto["FirstQuarter"]>[number];
let nextNum = 1;
const play = (type: string, clock = "", extra: Partial<RawPlay> = {}): RawPlay => ({
  NUMBEROFPLAY: nextNum++,
  CODETEAM: "          ",
  PLAYER_ID: "          ",
  PLAYER: null,
  PLAYTYPE: type,
  MARKERTIME: clock,
  POINTS_A: null,
  POINTS_B: null,
  ...extra,
});
const byHome = (player: string) => ({
  CODETEAM: "AAA       ",
  PLAYER_ID: `P${player}   `,
});
const dto = (lists: Partial<PlayByPlayDto>): PlayByPlayDto => ({
  CodeTeamA: "AAA       ",
  CodeTeamB: "BBB       ",
  ...lists,
});

describe("parsePlays", () => {
  it("trims codes and reads a null score as 0", () => {
    const { plays, scoreMismatches } = parsePlays(
      dto({
        FirstQuarter: [play("3FGM", "08:32", { ...byHome("000001"), POINTS_A: 3 })],
      }),
    );
    expect(plays[0]).toMatchObject({
      period: 1,
      sec: 512,
      side: 0,
      person: "000001",
      home: 3,
      away: 0,
    });
    expect(scoreMismatches).toBe(0);
  });

  it("reports a running score that differs from ours", () => {
    const basket = play("2FGM", "08:32", { ...byHome("000001"), POINTS_A: 3 });
    expect(parsePlays(dto({ FirstQuarter: [basket] })).scoreMismatches).toBe(1);
  });

  it("keeps the list order when NUMBEROFPLAY goes back", () => {
    const { plays } = parsePlays(
      dto({
        FirstQuarter: [
          play("D", "05:39", { NUMBEROFPLAY: 46 }),
          play("CM", "05:39", { NUMBEROFPLAY: 44 }),
        ],
      }),
    );
    expect(plays.map((p) => p.num)).toEqual([46, 44]);
  });

  it("starts the next overtime after EP, before its BP", () => {
    const { plays } = parsePlays(
      dto({
        ExtraTime: [
          play("BP"),
          play("EP"),
          play("IN", "05:00"),
          play("BP"),
          play("EP"),
          play("EG"),
        ],
      }),
    );
    expect(plays.map((p) => [p.type, p.period, p.sec])).toEqual([
      ["BP", 5, 300],
      ["EP", 5, 0],
      ["IN", 6, 300],
      ["BP", 6, 300],
      ["EP", 6, 0],
      ["EG", 6, 0],
    ]);
  });

  it("reads coach and bench fouls as team plays of a known type", () => {
    const foul = (type: string) =>
      play(type, "00:42", { CODETEAM: "AAA       ", PLAYER_ID: "CO_A      " });
    const game = parsePlays(dto({ FirstQuarter: [foul("C"), foul("B")] }));
    expect(game.plays.map((p) => [p.type, p.side, p.person])).toEqual([
      ["C", 0, null],
      ["B", 0, null],
    ]);
    expect(game.plays.every((p) => KNOWN_PLAY_TYPES.has(p.type))).toBe(true);
  });

  it("keeps an unknown play type and lets the check report it", () => {
    const game = parsePlays(dto({ FirstQuarter: [play("NEW", "05:00"), play("EG")] }));
    const check = checkGame({
      game,
      stints: [],
      shots: { shots: [], unmatched: 0 },
      box: [],
      finalScore: { home: 0, away: 0 },
    });
    expect(check.issues).toContain("unknown play types: NEW");
    expect(check.scoreOk).toBe(true);
  });
});

describe("timeline", () => {
  const at = (sec: number, extra: Partial<Play> = {}): Play => ({
    period: 4,
    sec,
    type: "TO",
    side: 0,
    person: "1",
    home: 0,
    away: 0,
    num: 1,
    ...extra,
  });

  it("never counts time twice when the clock goes up", () => {
    const steps = timeline([at(320), at(323), at(310)]);
    expect(steps.map((s) => s.from - s.to)).toEqual([280, 0, 10]);
  });

  it("judges clutch by the score before the play and keeps the assist with it", () => {
    const steps = timeline([
      at(301),
      at(300),
      at(200, { home: 5 }),
      at(100, { type: "3FGM", home: 8 }),
      at(100, { type: "AS", home: 8 }),
      at(90, { home: 8 }),
    ]);
    expect(steps.map((s) => s.clutch)).toEqual([false, true, true, true, true, false]);
  });

  it("splits a stint at the 5:00 mark", () => {
    const five = (prefix: string) => ["1", "2", "3", "4", "5"].map((n) => prefix + n);
    const starters = { home: five("h"), away: five("a") };
    const stints = courtStints([at(200, { type: "EP" })], starters);
    expect(stints.map((s) => [s.clutch, s.seconds])).toEqual([
      [false, 300],
      [true, 100],
    ]);
  });
});
