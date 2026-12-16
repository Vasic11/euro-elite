import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { DetailedBoxLine } from "./boxScore";
import type { GamePlayerLine } from "./game";
import type { ScheduledGame } from "./aggregate";
import { type RoundGameLines, playerOfTheRound, starSource } from "./playerOfRound";

const team = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});

function player(
  code: string,
  isHome: boolean,
  overrides: Partial<DetailedBoxLine> = {},
): GamePlayerLine {
  return {
    personCode: code,
    name: code,
    dorsal: null,
    isHome,
    line: {
      playerCode: code,
      teamCode: "",
      started: false,
      seconds: 1200,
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
    },
  };
}

function game(
  gameCode: number,
  [home, homeScore]: [string, number],
  [away, awayScore]: [string, number],
  players: GamePlayerLine[],
): RoundGameLines {
  return {
    gameCode,
    home: { team: team(home), score: homeScore },
    away: { team: team(away), score: awayScore },
    players,
  };
}

describe("playerOfTheRound", () => {
  it("is null without games or box scores", () => {
    expect(playerOfTheRound([])).toBeNull();
    expect(playerOfTheRound([game(1, ["A", 80], ["B", 70], [])])).toBeNull();
  });

  it("picks the highest PIR across every game of the round", () => {
    const best = playerOfTheRound([
      game(1, ["A", 80], ["B", 70], [player("p1", true, { pir: 20 })]),
      game(2, ["C", 70], ["D", 90], [player("p2", false, { pir: 31, points: 25 })]),
    ]);
    expect(best).toMatchObject({ personCode: "p2", gameCode: 2, won: true });
    expect(best?.line.points).toBe(25);
  });

  it("takes the club from the side he played for", () => {
    const best = playerOfTheRound([
      game(1, ["A", 70], ["B", 80], [player("p1", false, { pir: 10 })]),
    ]);
    expect(best?.team.code).toBe("B");
    expect(best?.opponent.code).toBe("A");
    expect(best?.won).toBe(true);
  });

  it("skips players who did not get on the court", () => {
    const best = playerOfTheRound([
      game(
        1,
        ["A", 80],
        ["B", 70],
        [player("dnp", true, { seconds: 0, pir: 50 }), player("p1", true, { pir: 5 })],
      ),
    ]);
    expect(best?.personCode).toBe("p1");
  });

  it("breaks ties by points, then fewer minutes, then the code", () => {
    const tie = (players: GamePlayerLine[]) =>
      playerOfTheRound([game(1, ["A", 80], ["B", 70], players)])?.personCode;
    expect(
      tie([
        player("a", true, { pir: 20, points: 10 }),
        player("b", true, { pir: 20, points: 12 }),
      ]),
    ).toBe("b");
    expect(
      tie([
        player("a", true, { pir: 20, points: 10, seconds: 1500 }),
        player("b", true, { pir: 20, points: 10, seconds: 1400 }),
      ]),
    ).toBe("b");
    expect(tie([player("b", true, { pir: 20 }), player("a", true, { pir: 20 })])).toBe(
      "a",
    );
  });
});

describe("starSource", () => {
  const scheduled = (
    gameCode: number,
    round: number,
    played: boolean,
  ): ScheduledGame => ({
    gameCode,
    round,
    phase: "RS",
    date: `2026-12-${String(gameCode).padStart(2, "0")}T19:00:00Z`,
    played,
    home: team("H"),
    away: team("A"),
    homeScore: 0,
    awayScore: 0,
    homeRegulation: 0,
    awayRegulation: 0,
    overtime: false,
  });
  const last = {
    round: 16,
    games: [1, 2, 3].map((code) => scheduled(code, 16, true)),
  };

  it("takes the current round's played games, with the progress", () => {
    const current = {
      round: 17,
      games: [scheduled(4, 17, true), scheduled(5, 17, true), scheduled(6, 17, false)],
    };
    const source = starSource(last, current);
    expect(source?.round).toBe(17);
    // Only played games: the unplayed one is never read
    expect(source?.games.map((g) => g.gameCode)).toEqual([4, 5]);
    expect(source?.progress).toEqual({ played: 2, total: 3 });
  });

  it("drops the progress once every game of the round is played", () => {
    const current = {
      round: 17,
      games: [scheduled(4, 17, true), scheduled(5, 17, true)],
    };
    const source = starSource(last, current);
    expect(source?.round).toBe(17);
    expect(source?.games).toHaveLength(2);
    expect(source?.progress).toBeNull();
  });

  it("falls back to the last completed round while the current one has no result", () => {
    const current = {
      round: 17,
      games: [scheduled(4, 17, false), scheduled(5, 17, false)],
    };
    const source = starSource(last, current);
    expect(source?.round).toBe(16);
    expect(source?.games.map((g) => g.gameCode)).toEqual([1, 2, 3]);
    expect(source?.progress).toBeNull();
    expect(starSource(last, null)?.round).toBe(16);
    expect(starSource(null, current)).toBeNull();
  });
});
