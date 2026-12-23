import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  parseLiveBody,
  playByPlaySchema,
  pointsSchema,
  syncBoxScoreResponseSchema,
} from "@/lib/euroleague/schemas";

import { decodePlays, isFlowOk } from "@/lib/stats/pbp/encode";

import { gamesNeedingPbp, PBP_REFRESH_MS, type PbpGame, pbpRows } from "./pbpRows";
import { boxScoreRows } from "./rows";

const TIP_OFF = new Date("2026-12-10T19:00:00Z");
const HOUR = 60 * 60 * 1000;
const after = (hours: number) => new Date(TIP_OFF.getTime() + hours * HOUR);

const game = (gameCode: number, extra: Partial<PbpGame> = {}): PbpGame => ({
  gameCode,
  round: 1,
  utcDate: TIP_OFF,
  played: true,
  homeClubCode: "AAA",
  awayClubCode: "BBB",
  homeScore: 0,
  awayScore: 0,
  boxScoreSyncedAt: TIP_OFF,
  pbpSyncedAt: null,
  ...extra,
});

const raw = (path: string) =>
  readFileSync(new URL(`../../fixtures/${path}`, import.meta.url), "utf8");

function load(prefix: string, extra: Partial<PbpGame> & { gameCode: number }) {
  const row = game(extra.gameCode, extra);
  const stats = syncBoxScoreResponseSchema.parse(
    JSON.parse(raw(`${prefix}stats-v3.json`)),
  );
  return {
    row,
    data: {
      plays: parseLiveBody(raw(`${prefix}playbyplay.json`), playByPlaySchema),
      points: parseLiveBody(raw(`${prefix}points.json`), pointsSchema),
      box: boxScoreRows("E2026", row, stats).stats,
    },
  };
}

const g144 = load("live/144/11-final-confirmed-", {
  gameCode: 144,
  homeClubCode: "ULK",
  awayClubCode: "RED",
  homeScore: 95,
  awayScore: 85,
});
const g176 = load("pbp/176/", {
  gameCode: 176,
  homeClubCode: "IST",
  awayClubCode: "MIL",
  homeScore: 72,
  awayScore: 77,
});

function stored(...args: Parameters<typeof pbpRows>) {
  const rows = pbpRows(...args);
  if ("rejected" in rows) throw new Error(rows.rejected.join(", "));
  return rows;
}

describe("gamesNeedingPbp", () => {
  const codes = (games: PbpGame[], now: Date, refresh = true, limit = 12) =>
    gamesNeedingPbp(games, now, { limit, refresh }).map((g) => g.gameCode);

  it("takes only played games with a box score", () => {
    const games = [
      game(1),
      game(2, { played: false }),
      game(3, { boxScoreSyncedAt: null }),
    ];
    expect(codes(games, after(3))).toEqual([1]);
  });

  it("puts missing games first, newest first, then refreshes, up to the limit", () => {
    const games = [
      game(1, { pbpSyncedAt: after(3) }),
      game(2),
      game(3, { utcDate: after(24) }),
    ];
    expect(codes(games, after(48))).toEqual([3, 2, 1]);
    expect(codes(games, after(48), true, 2)).toEqual([3, 2]);
    expect(codes(games, after(48), false)).toEqual([3, 2]);
  });

  it("refreshes a game exactly once", () => {
    const refreshAt = PBP_REFRESH_MS / HOUR;
    const early = game(1, { pbpSyncedAt: after(3) });
    expect(codes([early], after(refreshAt - 1))).toEqual([]);
    expect(codes([early], after(refreshAt))).toEqual([1]);
    const refreshed = game(1, { pbpSyncedAt: after(refreshAt) });
    expect(codes([refreshed], after(200))).toEqual([]);
  });
});

describe("pbpRows", () => {
  it.each([
    ["144", g144],
    ["176", g176],
  ])("maps recorded game %s", (_, { row, data }) => {
    const rows = stored("E2026", row, data);
    expect(rows.people).toEqual([]);
    expect(rows.pbp).toMatchObject({ gameCode: row.gameCode, lineupsOk: true });

    const attempts = data.box.reduce((sum, r) => sum + r.fg2Att + r.fg3Att, 0);
    expect(rows.shots).toHaveLength(attempts);
    expect(new Set(rows.shots.map((s) => s.num)).size).toBe(attempts);

    const clubs = new Map(data.box.map((r) => [r.personCode, r.clubCode]));
    for (const line of [...rows.shots, ...rows.periods]) {
      expect(line.clubCode).toBe(clubs.get(line.personCode));
    }
    const points = rows.periods
      .filter((p) => p.period !== 9)
      .reduce((sum, p) => sum + p.points, 0);
    expect(points).toBe(row.homeScore + row.awayScore);
  });

  it("rejects an empty body, other clubs and a wrong score", () => {
    const { row, data } = g144;
    expect(pbpRows("E2026", row, { ...data, plays: null })).toEqual({
      rejected: ["empty response"],
    });
    expect(pbpRows("E2026", { ...row, homeClubCode: "MAD" }, data)).toEqual({
      rejected: ["clubs ULK-RED, expected MAD-RED"],
    });
    expect(pbpRows("E2026", { ...row, homeScore: 96 }, data)).toEqual({
      rejected: ["score 95:85, expected 96:85"],
    });
  });

  it("rejects a game without its end and one without shots", () => {
    const { row, data } = g144;
    const plays = parseLiveBody(
      raw("live/144/09-after-buzzer-no-eg-playbyplay.json"),
      playByPlaySchema,
    );
    const rows = pbpRows("E2026", row, { ...data, plays });
    expect("rejected" in rows && rows.rejected).toContain("no EG play");
    expect(pbpRows("E2026", row, { ...data, points: { Rows: [] } })).toEqual({
      rejected: ["no shots"],
    });
  });

  it("stores a game whose +/- differs, with lineups marked wrong", () => {
    const { row, data } = g144;
    const [first, ...rest] = data.box;
    const box = [{ ...first, plusMinus: first.plusMinus + 1 }, ...rest];
    const rows = stored("E2026", row, { ...data, box });
    expect(rows.pbp.lineupsOk).toBe(false);
    expect(rows.issues).toHaveLength(1);
  });

  it("stores baskets out of order with flowOk false, lineups not affected", () => {
    const { row, data } = g144;
    expect(stored("E2026", row, data).pbp.events).not.toHaveProperty("flowOk");

    // Swap the first baskets of the two clubs, each keeping its own POINTS_A/B.
    const plays = structuredClone(data.plays!);
    const list = plays.FirstQuarter!;
    const basket = (club: string) =>
      list.findIndex((p) => /^[23]FGM/.test(p.PLAYTYPE) && p.CODETEAM.trim() === club);
    const [a, b] = [basket("ULK"), basket("RED")];
    [list[a], list[b]] = [list[b], list[a]];

    const rows = stored("E2026", row, { ...data, plays });
    expect(rows.pbp.events.flowOk).toBe(false);
    expect(isFlowOk(rows.pbp.events)).toBe(false);
    expect(rows.issues[0]).toMatch(/baskets with another running score/);
    expect(decodePlays(rows.pbp.events).at(-1)).toMatchObject({ home: 95, away: 85 });
    expect(rows.shots).toHaveLength(stored("E2026", row, data).shots.length);
    // A wrong final score is still rejected.
    expect(
      pbpRows("E2026", { ...row, awayScore: 84 }, { ...data, plays }),
    ).toHaveProperty("rejected");
  });

  it("keeps lineupsOk and flowOk apart", () => {
    const { row, data } = g144;
    const plays = structuredClone(data.plays!);
    // Only the API's running score is off; order and substitutions are fine.
    const basket = plays.SecondQuarter!.find((p) => p.PLAYTYPE.trim() === "2FGM")!;
    basket.POINTS_A = (basket.POINTS_A ?? 0) + 1;
    const { pbp } = stored("E2026", row, { ...data, plays });
    expect(pbp.lineupsOk).toBe(true);
    expect(isFlowOk(pbp.events)).toBe(false);
  });

  it("adds a player missing from the box score, or rejects without a name", () => {
    const { row, data } = g176;
    // Dario Saric scored the first basket of this game.
    const box = data.box.filter((r) => r.personCode !== "003112");
    expect(stored("E2026", row, { ...data, box }).people).toEqual([
      { code: "003112", name: "SARIC, DARIO" },
    ]);

    const nameless = structuredClone(data.plays!);
    for (const list of Object.values(nameless)) {
      if (!Array.isArray(list)) continue;
      for (const play of list) play.PLAYER = null;
    }
    expect(pbpRows("E2026", row, { ...data, plays: nameless, box })).toEqual({
      rejected: ["unknown player 003112 without a name"],
    });
  });
});
