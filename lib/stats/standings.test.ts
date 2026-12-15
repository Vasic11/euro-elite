import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import fixture from "./__fixtures__/standings-e2026-r14.json";
import type { ScheduledGame } from "./aggregate";
import {
  computeStandings,
  formatPct,
  formatRecord,
  formatStreak,
  nextRound,
  recentForm,
  regulationPoints,
  teamGames,
  venueTable,
} from "./standings";

const team = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});
let n = 0;
function game(
  round: number,
  home: string,
  away: string,
  hs: number,
  as: number,
  {
    played = true,
    regulation,
    phase = "RS",
  }: { played?: boolean; regulation?: [number, number]; phase?: string } = {},
): ScheduledGame {
  n++;
  return {
    gameCode: n,
    round,
    phase,
    date: `2026-10-${String(round).padStart(2, "0")}T18:${String(n % 60).padStart(2, "0")}:00Z`,
    played,
    home: team(home),
    away: team(away),
    homeScore: played ? hs : 0,
    awayScore: played ? as : 0,
    homeRegulation: played ? (regulation?.[0] ?? hs) : 0,
    awayRegulation: played ? (regulation?.[1] ?? as) : 0,
    overtime: regulation != null,
  };
}
const order = (games: ScheduledGame[]) => computeStandings(games).map((r) => r.team.code);

describe("computeStandings", () => {
  it("orders by wins, then point difference", () => {
    const games = [
      game(1, "A", "B", 80, 70), // A +10
      game(1, "C", "D", 90, 60), // C +30
      game(2, "B", "C", 75, 70), // B beats C
      game(2, "D", "A", 60, 80), // A beats D
    ];
    const table = computeStandings(games);
    // B and C are 1-1 and have met once: C is ahead on point difference (+25 vs -5)
    expect(table.map((r) => r.team.code)).toEqual(["A", "C", "B", "D"]);
    expect(table[0]).toMatchObject({
      played: 2,
      wins: 2,
      losses: 0,
      pointsFor: 160,
      pointsAgainst: 130,
      home: { wins: 1, losses: 0 },
      away: { wins: 1, losses: 0 },
    });
  });

  it("uses head-to-head once both games between two tied clubs are played", () => {
    const games = [
      game(1, "A", "B", 80, 70), // A +10
      game(2, "B", "A", 75, 70), // B +5: 1-1, A ahead +5 head-to-head
      game(3, "B", "C", 120, 60), // B gets the better overall difference
      game(4, "A", "C", 70, 69),
    ];
    // A and B are 2-1; B leads on overall difference (+55 vs +6), A on head-to-head
    expect(order(games).slice(0, 2)).toEqual(["A", "B"]);
  });

  it("ignores head-to-head while games between the tied clubs are still to play", () => {
    const games = [
      game(1, "A", "B", 80, 79), // A beat B in their only game so far
      game(2, "B", "C", 100, 60),
      game(3, "C", "A", 90, 70),
    ];
    // All three are 1-1 with 3 of 6 meetings played: overall difference decides
    expect(order(games)).toEqual(["B", "A", "C"]);
  });

  it("restarts the tiebreak with the clubs still tied after a partial split", () => {
    const games = [
      // A sweeps B (+20), B sweeps C (+10), C sweeps A (+30): everyone 2-2 among them.
      // Head-to-head difference: C +20, A -10, B -10.
      game(1, "A", "B", 80, 70),
      game(2, "B", "A", 70, 80),
      game(3, "B", "C", 80, 75),
      game(4, "C", "B", 70, 75),
      game(5, "C", "A", 85, 70),
      game(6, "A", "C", 70, 85),
      // One more win each against X, so A, B and C end 3-2. B has the best
      // overall difference (+40) but A beat B twice.
      game(7, "B", "X", 100, 50),
      game(8, "A", "X", 61, 60),
      game(9, "C", "X", 61, 60),
    ];
    expect(order(games)).toEqual(["C", "A", "B", "X"]);
  });

  it("does not count overtime points, but counts the overtime result", () => {
    const games = [
      game(1, "A", "B", 95, 90, { regulation: [80, 80] }),
      game(2, "B", "A", 70, 60),
    ];
    const a = computeStandings(games).find((r) => r.team.code === "A")!;
    expect(a).toMatchObject({
      pointsFor: 140,
      pointsAgainst: 150,
      overtime: { wins: 1, losses: 0 },
    });
  });

  it("keeps the last 10 results, oldest first", () => {
    const games = Array.from({ length: 12 }, (_, i) =>
      game(i + 1, "A", "B", i % 2 ? 70 : 80, 75),
    );
    const a = computeStandings(games).find((r) => r.team.code === "A")!;
    expect(a.lastTen).toEqual(["W", "L", "W", "L", "W", "L", "W", "L", "W", "L"]);
  });

  it("gives the last five results with the newest on the right", () => {
    // A: W, W, L, W, L, L by date. The schedule is passed newest first, as the
    // API sends it, so the order must come from the dates.
    const results = [80, 80, 70, 80, 70, 70];
    const games = results.map((hs, i) => game(i + 1, "A", "B", hs, 75)).toReversed();
    const a = computeStandings(games).find((r) => r.team.code === "A")!;
    expect(recentForm(a.lastTen)).toEqual(["W", "L", "W", "L", "L"]);
    expect(recentForm(a.lastTen).at(-1)).toBe("L"); // round 6, the newest game
  });

  it("gives fewer than five results early in the season", () => {
    const games = [game(1, "A", "B", 80, 75), game(2, "B", "A", 80, 75)];
    const a = computeStandings(games).find((r) => r.team.code === "A")!;
    expect(recentForm(a.lastTen)).toEqual(["W", "L"]);
  });

  it("includes clubs without a game and has no change before round 2", () => {
    const table = computeStandings([game(1, "A", "B", 0, 0, { played: false })]);
    expect(table).toHaveLength(2);
    expect(table[0]).toMatchObject({ played: 0, change: null });
  });

  it("ignores play-in, playoff and Final Four games", () => {
    const regular = [
      game(1, "A", "B", 80, 70),
      game(2, "C", "A", 75, 70),
      game(3, "B", "C", 90, 60),
    ];
    // A later-round overtime playoff win for the last club, against the leader:
    // counted, it would change wins, points, H/A, OT, L10 and the place change.
    const playoffs = [
      game(4, "C", "B", 101, 99, { phase: "PO", regulation: [88, 88] }),
      game(5, "A", "C", 60, 90, { phase: "PI" }),
      game(6, "B", "A", 50, 100, { phase: "FF" }),
    ];
    expect(computeStandings([...regular, ...playoffs])).toEqual(
      computeStandings(regular),
    );
  });

  it("reports places gained since the previous round", () => {
    const games = [game(1, "A", "B", 80, 70), game(2, "B", "A", 90, 70)];
    // After round 1: A, B. After round 2 both are 1-1 and B wins on head-to-head (+10).
    const table = computeStandings(games);
    expect(table.map((r) => [r.team.code, r.change])).toEqual([
      ["B", 1],
      ["A", -1],
    ]);
  });
});

describe("official standings, 2026-27 after round 14", () => {
  const games: ScheduledGame[] = fixture.games.map(
    ([round, date, home, away, hs, as, hr, ar, ot], i) => ({
      gameCode: i + 1,
      round: Number(round),
      phase: "RS",
      date: String(date),
      played: true,
      home: team(String(home)),
      away: team(String(away)),
      homeScore: Number(hs),
      awayScore: Number(as),
      homeRegulation: Number(hr),
      awayRegulation: Number(ar),
      overtime: ot === 1,
    }),
  );
  const table = computeStandings(games);

  it("has the official order, six 8-6 clubs included", () => {
    expect(table.map((r) => r.team.code)).toEqual(fixture.official.map((o) => o.code));
  });

  it("has the official columns for every club", () => {
    const direction = (c: number | null) => (!c ? "Equal" : c > 0 ? "Up" : "Down");
    expect(
      table.map((r) => ({
        code: r.team.code,
        pointsFor: r.pointsFor,
        pointsAgainst: r.pointsAgainst,
        // The official table writes "78.6%"; we show ".786", same number.
        winPct: `${Number(((r.wins / r.played) * 100).toFixed(1))}%`,
        home: formatRecord(r.home),
        away: formatRecord(r.away),
        overtime: formatRecord(r.overtime),
        lastTen: formatRecord({
          wins: r.lastTen.filter((x) => x === "W").length,
          losses: r.lastTen.filter((x) => x === "L").length,
        }),
        change: direction(r.change),
      })),
    ).toEqual(fixture.official);
  });
});

describe("regulationPoints", () => {
  it("sums the four quarters and ignores overtimes", () => {
    expect(regulationPoints([20, 20, 20, 20, 9], 89)).toBe(80);
  });
  it("falls back to the final score without partials", () => {
    expect(regulationPoints(null, 77)).toBe(77);
  });
});

describe("formatPct", () => {
  it("always has three decimals and no leading zero", () => {
    expect(formatPct({ wins: 12, played: 15 })).toBe(".800");
    expect(formatPct({ wins: 11, played: 14 })).toBe(".786");
    expect(formatPct({ wins: 7, played: 14 })).toBe(".500");
    expect(formatPct({ wins: 0, played: 3 })).toBe(".000");
  });
  it("writes a perfect record as 1.000 and no games as .000", () => {
    expect(formatPct({ wins: 5, played: 5 })).toBe("1.000");
    expect(formatPct({ wins: 0, played: 0 })).toBe(".000");
  });
});

describe("streak", () => {
  it("counts the latest run over every game, not only the last ten", () => {
    const games = [game(1, "A", "B", 70, 80)]; // A loses round 1
    for (let r = 2; r <= 12; r++) games.push(game(r, "A", "B", 90, 80)); // then wins 11
    const [a, b] = computeStandings(games);
    expect(a.team.code).toBe("A");
    expect(a.streak).toEqual({ result: "W", count: 11 });
    expect(a.lastTen).toHaveLength(10);
    expect(b.streak).toEqual({ result: "L", count: 11 });
  });
  it("restarts when the result changes", () => {
    const games = [
      game(1, "A", "B", 90, 80),
      game(2, "A", "B", 90, 80),
      game(3, "B", "A", 90, 80),
    ];
    const a = computeStandings(games).find((r) => r.team.code === "A")!;
    expect(a.streak).toEqual({ result: "L", count: 1 });
  });
  it("is null before the first game and formats as W9 / L7", () => {
    const [row] = computeStandings([game(1, "A", "B", 0, 0, { played: false })]);
    expect(row.streak).toBeNull();
    expect(formatStreak(null)).toBe("–");
    expect(formatStreak({ result: "W", count: 9 })).toBe("W9");
    expect(formatStreak({ result: "L", count: 7 })).toBe("L7");
  });
});

describe("venueTable", () => {
  const games = [
    game(1, "A", "B", 80, 70), // A home W +10
    game(1, "C", "D", 90, 60), // C home W +30
    game(2, "B", "A", 75, 70), // B home W +5, A away L
    game(2, "D", "C", 60, 80), // C away W
    game(3, "A", "C", 70, 85), // A home L -15, C away W
    game(3, "B", "D", 0, 0, { played: false }),
    game(4, "A", "D", 99, 50, { phase: "PO" }), // playoffs never count
  ];

  it("counts only home games, ordered by wins, difference, points scored", () => {
    const home = venueTable(games, "home");
    expect(home.map((r) => r.team.code)).toEqual(["C", "B", "A", "D"]);
    const a = home.find((r) => r.team.code === "A")!;
    expect(a).toMatchObject({
      played: 2,
      wins: 1,
      losses: 1,
      pointsFor: 150,
      pointsAgainst: 155,
    });
    expect(a.away).toEqual({ wins: 0, losses: 0 });
    expect(a.streak).toEqual({ result: "L", count: 1 });
    expect(home.every((r) => r.change === null)).toBe(true);
  });

  it("counts only away games", () => {
    const away = venueTable(games, "away");
    expect(away.map((r) => r.team.code)).toEqual(["C", "A", "B", "D"]); // A lost by 5, B by 10, D by 30
    expect(away[0]).toMatchObject({ played: 2, wins: 2, losses: 0 });
  });

  it("breaks a tie in wins and difference by points scored, not head-to-head", () => {
    const tied = [
      game(1, "A", "X", 90, 80),
      game(1, "B", "Y", 100, 90),
      game(2, "X", "A", 1, 0),
    ];
    expect(
      venueTable(tied, "home")
        .map((r) => r.team.code)
        .slice(0, 2),
    ).toEqual(["B", "A"]);
  });
});

describe("teamGames i nextRound", () => {
  it("deli utakmice tima na rezultate i naredne", () => {
    const games = [
      game(1, "A", "B", 80, 70),
      game(2, "C", "A", 0, 0, { played: false }),
      game(3, "A", "D", 0, 0, { played: false }),
    ];
    const { results, upcoming } = teamGames("A", games);
    expect(results).toHaveLength(1);
    expect(upcoming.map((g) => g.round)).toEqual([2, 3]);
    expect(nextRound(games).map((g) => g.round)).toEqual([2]);
  });
});
