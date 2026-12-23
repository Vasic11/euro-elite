import { describe, expect, it } from "vitest";

import type { ScheduledGame } from "./aggregate";
import type { DetailedBoxLine } from "./boxScore";
import {
  type GamePlayerLine,
  gameState,
  lastCompletedRound,
  periodLabels,
  teamBox,
} from "./game";

function line(overrides: Partial<DetailedBoxLine> = {}): DetailedBoxLine {
  return {
    playerCode: "P",
    teamCode: "T",
    started: false,
    seconds: 600,
    points: 0,
    twoMade: 0,
    twoAttempted: 0,
    threeMade: 0,
    threeAttempted: 0,
    ftMade: 0,
    ftAttempted: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    turnovers: 0,
    pir: 0,
    offRebounds: 0,
    defRebounds: 0,
    blocksAgainst: 0,
    foulsCommitted: 0,
    foulsDrawn: 0,
    plusMinus: 0,
    ...overrides,
  };
}

function player(
  name: string,
  dorsal: number | null,
  overrides: Partial<DetailedBoxLine> = {},
  isHome = true,
): GamePlayerLine {
  return { personCode: name, name, dorsal, isHome, line: line(overrides) };
}

describe("gameState", () => {
  it("is final once played and scheduled before", () => {
    expect(gameState({ played: true })).toBe("final");
    expect(gameState({ played: false })).toBe("scheduled");
  });
});

describe("periodLabels", () => {
  it("names four quarters", () => {
    expect(periodLabels(4)).toEqual(["Q1", "Q2", "Q3", "Q4"]);
  });

  it("numbers every overtime", () => {
    expect(periodLabels(6)).toEqual(["Q1", "Q2", "Q3", "Q4", "OT1", "OT2"]);
  });

  it("is empty without partials", () => {
    expect(periodLabels(0)).toEqual([]);
  });
});

describe("teamBox", () => {
  it("puts starters first, then the most minutes, then the jersey number", () => {
    const box = teamBox(
      [
        player("Bench long", 9, { seconds: 1500 }),
        player("Starter short", 30, { started: true, seconds: 900 }),
        player("Starter long", 4, { started: true, seconds: 1800 }),
        player("Bench tie b", 12, { seconds: 300 }),
        player("Bench tie a", 7, { seconds: 300 }),
      ],
      true,
    );
    expect(box.played.map((p) => p.name)).toEqual([
      "Starter long",
      "Starter short",
      "Bench long",
      "Bench tie a",
      "Bench tie b",
    ]);
  });

  it("keeps only the requested side", () => {
    const box = teamBox([player("Home", 1), player("Away", 2, {}, false)], false);
    expect(box.played.map((p) => p.name)).toEqual(["Away"]);
  });

  it("lists 0-second players separately, by number, and leaves them out of the total", () => {
    const box = teamBox(
      [
        player("Scorer", 5, {
          points: 20,
          twoMade: 7,
          twoAttempted: 10,
          ftMade: 6,
          ftAttempted: 8,
        }),
        player("Other", 6, {
          points: 11,
          threeMade: 3,
          threeAttempted: 6,
          ftMade: 2,
          ftAttempted: 2,
        }),
        player("Dnp late", 44, { seconds: 0, points: 99 }),
        player("Dnp early", 3, { seconds: 0 }),
      ],
      true,
    );
    expect(box.dnp.map((p) => p.name)).toEqual(["Dnp early", "Dnp late"]);
    expect(box.total?.values.points).toBe(31);
    expect(box.total?.games).toBe(2);
    expect(box.total?.values.seconds).toBe(1200);
  });

  it("a player on the court with 0:00 has played, and his line counts (live)", () => {
    const players = [
      player("Starter", 5, { started: true, points: 4 }),
      player("Just in", 9, { seconds: 0, foulsCommitted: 1 }),
      player("Bench", 11, { seconds: 0 }),
    ];
    const live = teamBox(players, true, new Set(["Just in"]));
    expect(live.played.map((p) => p.name)).toEqual(["Starter", "Just in"]);
    expect(live.dnp.map((p) => p.name)).toEqual(["Bench"]);
    expect(live.total?.values).toMatchObject({ points: 4, foulsCommitted: 1 });
    // Without `onCourt` (a played game) 0 seconds is still "did not play".
    expect(teamBox(players, true).dnp).toHaveLength(2);
  });

  it("has a total at tip-off, when all five are on the court with 0:00", () => {
    const box = teamBox([player("A", 1, { seconds: 0 })], true, new Set(["A"]));
    expect(box.total?.values.points).toBe(0);
  });

  it("computes team percentages from summed makes and attempts", () => {
    const box = teamBox(
      [
        player("A", 1, { twoMade: 1, twoAttempted: 1 }),
        player("B", 2, { twoMade: 1, twoAttempted: 3 }),
      ],
      true,
    );
    // 2/4 = 50 %, not the average of 100 % and 33 %.
    expect(box.total?.twoPct).toBe(50);
    expect(box.total?.threePct).toBeNull();
  });

  it("has no total without a box score", () => {
    expect(teamBox([], true)).toEqual({ played: [], dnp: [], total: null });
  });
});

function game(
  round: number,
  played: boolean,
  date: string,
  gameCode = round,
): ScheduledGame {
  const team = { code: "A", name: "A", shortName: "A", crestUrl: null };
  return {
    gameCode,
    round,
    phase: "RS",
    date,
    played,
    home: team,
    away: { ...team, code: "B" },
    homeScore: 0,
    awayScore: 0,
    homeRegulation: 0,
    awayRegulation: 0,
    overtime: false,
  };
}

describe("lastCompletedRound", () => {
  it("returns the highest round with every game played, by date", () => {
    const games = [
      game(1, true, "2026-10-01T18:00:00Z", 1),
      game(2, true, "2026-10-09T19:00:00Z", 3),
      game(2, true, "2026-10-08T19:00:00Z", 2),
      game(3, true, "2026-10-15T19:00:00Z", 4),
      game(3, false, "2026-10-16T19:00:00Z", 5),
    ];
    expect(lastCompletedRound(games).map((g) => g.gameCode)).toEqual([2, 3]);
  });

  it("is empty before the first round is over", () => {
    expect(lastCompletedRound([game(1, false, "2026-10-01T18:00:00Z")])).toEqual([]);
    expect(lastCompletedRound([])).toEqual([]);
  });
});
