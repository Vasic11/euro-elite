import { describe, expect, it } from "vitest";

import {
  checkSeasons,
  defaultSeasons,
  finalFourStage,
  historySeasonSchema,
  retryAfterMs,
  toHistoryRows,
} from "./history-rows.mjs";

/** A trimmed game of /v2/.../seasons/{s}/games, with the fields we read. */
function apiGame(over: Record<string, unknown> = {}) {
  return {
    gameCode: 1,
    played: true,
    round: 1,
    utcDate: "2024-10-03T18:00:00Z",
    phaseType: { code: "RS", alias: "REGULAR SEASON", name: "Regular Season" },
    group: { rawName: "Regular Season" },
    local: { club: { code: "MAD", name: "Real Madrid" }, score: 85 },
    road: { club: { code: "BAR", name: "FC Barcelona" }, score: 80 },
    // The API's `winner` is the season's champion, never read.
    winner: { code: "PAN" },
    ...over,
  };
}

describe("historySeasonSchema", () => {
  it("accepts a real-shaped response and ignores extra fields", () => {
    const parsed = historySeasonSchema.parse({ data: [apiGame()], total: 1 });
    expect(parsed.data[0]).not.toHaveProperty("winner");
  });

  it("accepts a game without a group", () => {
    expect(() =>
      historySeasonSchema.parse({ data: [apiGame({ group: null })] }),
    ).not.toThrow();
  });

  it("rejects a response without data (e.g. an error body)", () => {
    expect(() => historySeasonSchema.parse({ message: "rate limited" })).toThrow();
  });
});

describe("toHistoryRows", () => {
  const rows = (games: unknown[]) =>
    toHistoryRows("E2024", historySeasonSchema.parse({ data: games }));

  it("maps a game to snake_case columns", () => {
    expect(rows([apiGame()])).toEqual([
      {
        season_code: "E2024",
        game_code: 1,
        phase: "RS",
        stage: null,
        round: 1,
        utc_date: "2024-10-03T18:00:00Z",
        home_club_code: "MAD",
        away_club_code: "BAR",
        home_score: 85,
        away_score: 80,
      },
    ]);
  });

  it("skips unplayed games (E2019 stopped season, 0-0)", () => {
    expect(
      rows([apiGame({ played: false, local: { club: { code: "MAD" }, score: 0 } })]),
    ).toEqual([]);
  });

  it("keeps a forfeit as the API records it", () => {
    const [row] = rows([
      apiGame({
        local: { club: { code: "TEL" }, score: 20 },
        road: { club: { code: "PAM" }, score: 0 },
      }),
    ]);
    expect([row.home_score, row.away_score]).toEqual([20, 0]);
  });

  it("trims padded club codes", () => {
    const [row] = rows([apiGame({ local: { club: { code: "MAD   " }, score: 80 } })]);
    expect(row.home_club_code).toBe("MAD");
  });

  it("sets the Final Four stage only for FF games", () => {
    const [ff, po] = rows([
      apiGame({
        gameCode: 1,
        phaseType: { code: "FF" },
        group: { rawName: "CHAMPIONSHIP GAME \t" },
      }),
      apiGame({
        gameCode: 2,
        phaseType: { code: "PO" },
        group: { rawName: "Quarterfinal 2" },
      }),
    ]);
    expect(ff.stage).toBe("final");
    expect(po.stage).toBeNull();
  });

  it("keeps one row per game code", () => {
    expect(rows([apiGame(), apiGame()])).toHaveLength(1);
  });
});

describe("finalFourStage", () => {
  it.each([
    ["CHAMPIONSHIP GAME", "final"],
    ["CHAMPIONSHIP GAME ", "final"],
    ["CHAMPIONSHIP GAME \t", "final"],
    ["SEMIFINAL A", "semifinal"],
    ["Semifinal B", "semifinal"],
    ["SEMIFINAL B ", "semifinal"],
    ["THIRD PLACE GAME", "third"],
    ["3RD PLACE GAME", "third"],
    ["Something else", null],
    [null, null],
  ])("%j -> %j", (raw, stage) => {
    expect(finalFourStage(raw)).toBe(stage);
  });
});

describe("seasons", () => {
  it("defaults to E2000 up to the season before the current one", () => {
    const seasons = defaultSeasons("E2026");
    expect(seasons[0]).toBe("E2000");
    expect(seasons.at(-1)).toBe("E2025");
    expect(seasons).toHaveLength(26);
  });

  it("refuses the current season, a future one and malformed codes", () => {
    expect(checkSeasons(["E2025"], "E2026").ok).toBe(true);
    expect(checkSeasons(["E2026"], "E2026").ok).toBe(false);
    expect(checkSeasons(["E2030"], "E2026").ok).toBe(false);
    expect(checkSeasons(["E1999"], "E2026").ok).toBe(false);
    expect(checkSeasons(["2024"], "E2026").ok).toBe(false);
  });
});

describe("retryAfterMs", () => {
  it("waits the seconds the header asks for, up to the limit", () => {
    expect(retryAfterMs("269")).toBe(269_000);
    expect(retryAfterMs("3600")).toBeNull();
    expect(retryAfterMs(null)).toBeNull();
    expect(retryAfterMs("Wed, 21 Oct 2026 07:28:00 GMT")).toBeNull();
  });
});
