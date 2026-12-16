import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { nextGames, previousGames } from "./gameNeighbors";

const club = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});

function game(
  gameCode: number,
  day: number,
  home: string,
  away: string,
  score: [number, number] | null,
): ScheduledGame {
  const [homeScore, awayScore] = score ?? [0, 0];
  return {
    gameCode,
    round: day,
    phase: "RS",
    date: `2026-10-${String(day).padStart(2, "0")}T18:00:00.000Z`,
    played: score != null,
    home: club(home),
    away: club(away),
    homeScore,
    awayScore,
    homeRegulation: homeScore,
    awayRegulation: awayScore,
    overtime: false,
  };
}

const ref = (g: ScheduledGame) => ({ gameCode: g.gameCode, home: g.home, away: g.away });

// Out of date order on purpose: the order must come from the dates.
const schedule = [
  game(5, 9, "PAR", "MAD", null),
  game(1, 1, "PAR", "MAD", [80, 75]),
  game(4, 7, "BAR", "PAR", null),
  game(2, 3, "MAD", "BAR", [70, 82]),
  game(3, 5, "OLY", "PAR", [90, 88]),
  game(6, 8, "OLY", "MAD", null),
];

describe("nextGames", () => {
  it("gives each club's earliest unplayed game by date, home club first", () => {
    const next = nextGames(ref(schedule[1]), schedule);
    expect(next.map((n) => [n.team.code, n.gameCode])).toEqual([
      ["PAR", 4],
      ["MAD", 6],
    ]);
  });

  it("is told from the club's side: away game, no score", () => {
    const [par] = nextGames(ref(schedule[1]), schedule);
    expect(par).toMatchObject({
      isHome: false,
      opponent: { code: "BAR" },
      round: 7,
      score: null,
    });
  });

  it("never returns the game itself", () => {
    // Game 4 itself is BAR's only unplayed game, so BAR has none after it.
    const next = nextGames(ref(schedule[2]), schedule);
    expect(next.map((n) => [n.team.code, n.gameCode])).toEqual([["PAR", 5]]);
  });

  it("leaves out a club with nothing left", () => {
    const done = [game(1, 1, "PAR", "MAD", [80, 75]), game(2, 2, "MAD", "BAR", null)];
    expect(nextGames(ref(done[0]), done).map((n) => n.team.code)).toEqual(["MAD"]);
    expect(nextGames(ref(done[0]), [done[0]])).toEqual([]);
  });
});

describe("previousGames", () => {
  it("gives each club's latest played game with the result from its side", () => {
    const prev = previousGames(ref(schedule[0]), schedule);
    expect(prev).toMatchObject([
      {
        team: { code: "PAR" },
        gameCode: 3,
        isHome: false,
        opponent: { code: "OLY" },
        score: { team: 88, opponent: 90, result: "L" },
      },
      {
        team: { code: "MAD" },
        gameCode: 2,
        isHome: true,
        score: { team: 70, opponent: 82, result: "L" },
      },
    ]);
  });

  it("never returns the game itself and skips a club with no played game", () => {
    const early = [game(1, 1, "PAR", "MAD", [80, 75]), game(2, 2, "PAR", "OLY", null)];
    expect(previousGames(ref(early[0]), early)).toEqual([]);
    expect(previousGames(ref(early[1]), early)).toMatchObject([
      { team: { code: "PAR" }, gameCode: 1, score: { result: "W" } },
    ]);
  });
});
