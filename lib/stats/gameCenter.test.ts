import { describe, expect, it } from "vitest";

import type { Player, TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { type DetailedBoxLine, statRow } from "./boxScore";
import type { GamePlayerLine } from "./game";
import {
  GAME_LEADER_STATS,
  gameLeaderRows,
  matchInfo,
  MIN_ATTEMPTS,
  sideLeader,
  recentResults,
  seasonMeetings,
  teamComparison,
  teamLeaders,
} from "./gameCenter";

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
  homeScore: number,
  awayScore: number,
  played = true,
): ScheduledGame {
  return {
    gameCode,
    round: day,
    phase: "RS",
    date: `2026-10-${String(day).padStart(2, "0")}T18:00:00.000Z`,
    played,
    home: club(home),
    away: club(away),
    homeScore,
    awayScore,
    homeRegulation: homeScore,
    awayRegulation: awayScore,
    overtime: false,
  };
}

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

const gp = (
  name: string,
  isHome: boolean,
  overrides: Partial<DetailedBoxLine>,
): GamePlayerLine => ({
  personCode: name,
  name,
  dorsal: null,
  isHome,
  line: line(overrides),
});

describe("recentResults", () => {
  // The schedule arrives newest first from the API; order must not matter.
  const schedule = [
    game(7, 7, "A", "B", 0, 0, false),
    game(1, 1, "A", "B", 80, 70),
    game(6, 6, "C", "A", 90, 85),
    game(2, 2, "B", "A", 60, 75),
    game(5, 5, "A", "C", 88, 77),
    game(3, 3, "A", "C", 70, 71),
    game(4, 4, "D", "A", 66, 99),
  ];

  it("returns the last five played games, oldest first, from the club's side", () => {
    const results = recentResults("A", schedule);
    expect(results.map((r) => r.gameCode)).toEqual([2, 3, 4, 5, 6]);
    expect(results.map((r) => r.result)).toEqual(["W", "L", "W", "W", "L"]);
    expect(results[0]).toMatchObject({
      opponent: club("B"),
      isHome: false,
      teamScore: 75,
      opponentScore: 60,
    });
  });

  it("returns fewer early in the season", () => {
    expect(recentResults("D", schedule)).toHaveLength(1);
  });
});

describe("seasonMeetings", () => {
  it("lists the other games between the two clubs by date, played or not", () => {
    const schedule = [
      game(9, 9, "B", "A", 0, 0, false),
      game(3, 3, "A", "C", 1, 0),
      game(1, 1, "A", "B", 80, 70),
      game(5, 5, "B", "A", 77, 70),
    ];
    expect(seasonMeetings("A", "B", schedule, 5).map((g) => g.gameCode)).toEqual([1, 9]);
  });
});

describe("teamLeaders", () => {
  function player(code: string, team: string, games: number, points: number): Player {
    return {
      code,
      name: code,
      jerseyNumber: null,
      position: null,
      country: null,
      heightCm: null,
      weightKg: null,
      birthDate: null,
      imageUrl: null,
      team: club(team),
      averages: {
        games,
        minutes: 20,
        points,
        rebounds: points / 2,
        assists: 1,
        steals: 0,
        blocks: 0,
        turnovers: 0,
        pir: points,
        fieldGoalPct: 0,
        threePointPct: 0,
        freeThrowPct: 0,
      },
      missedLastGame: false,
      previousClub: null,
      outSince: null,
    };
  }

  it("picks the club's leader in each category among its regulars", () => {
    const players = [
      player("star", "A", 10, 18),
      player("cameo", "A", 2, 30),
      player("other", "B", 10, 25),
    ];
    const leaders = teamLeaders(players, "A");
    expect(leaders.map((l) => [l.key, l.player.code, l.value])).toEqual([
      ["points", "star", 18],
      ["rebounds", "star", 9],
      ["assists", "star", 1],
      ["pir", "star", 18],
    ]);
  });

  it("is empty for a club without players", () => {
    expect(teamLeaders([], "A")).toEqual([]);
  });
});

describe("sideLeader", () => {
  const stat = (key: string) => GAME_LEADER_STATS.find((s) => s.key === key)!;

  it("picks the top player of one side; a tie goes to fewer minutes, then name", () => {
    const players = [
      gp("Zed", true, { points: 20, rebounds: 5, seconds: 1800 }),
      gp("Amy", true, { points: 20, rebounds: 5, seconds: 1800 }),
      gp("Bob", true, { points: 20, rebounds: 2, seconds: 1200 }),
      gp("Away", false, { points: 40, rebounds: 20 }),
      gp("Dnp", true, { points: 99, seconds: 0 }),
    ];
    expect(sideLeader(players, true, stat("pts"))).toMatchObject({
      player: { name: "Bob" },
      value: 20,
      text: "20",
    });
    expect(sideLeader(players, true, stat("reb"))?.player.name).toBe("Amy");
  });

  it("leaves a counting stat empty when nobody has one, but not PIR", () => {
    const players = [gp("A", true, { blocks: 0, pir: -2 })];
    expect(sideLeader(players, true, stat("blk"))).toBeNull();
    expect(sideLeader(players, true, stat("pir"))?.value).toBe(-2);
  });

  it("counts only shooters with the minimum attempts", () => {
    const players = [
      gp("Perfect", true, { threeMade: 2, threeAttempted: 2 }),
      gp("Volume", true, { threeMade: 3, threeAttempted: MIN_ATTEMPTS.three + 1 }),
      gp("Cold", true, { threeMade: 1, threeAttempted: 5 }),
    ];
    expect(sideLeader(players, true, stat("3p"))).toMatchObject({
      player: { name: "Volume" },
      value: 75,
      text: "75.0%",
      detail: "3/4",
    });
  });

  it("breaks a percentage tie by fewer minutes, then name", () => {
    const players = [
      gp("Long", true, { ftMade: 4, ftAttempted: 4, seconds: 2000 }),
      gp("Short", true, { ftMade: 6, ftAttempted: 6, seconds: 900 }),
    ];
    expect(sideLeader(players, true, stat("ft"))?.player.name).toBe("Short");
  });

  it("is empty when nobody reaches the minimum, or nobody played", () => {
    const players = [gp("A", true, { twoMade: 3, twoAttempted: MIN_ATTEMPTS.two - 1 })];
    expect(sideLeader(players, true, stat("2p"))).toBeNull();
    expect(sideLeader([], true, stat("pts"))).toBeNull();
  });
});

describe("gameLeaderRows", () => {
  const players = [
    gp("H", true, { points: 20, turnovers: 5 }),
    gp("A", false, { points: 15, turnovers: 2 }),
  ];
  const rows = Object.fromEntries(gameLeaderRows(players).map((r) => [r.key, r]));

  it("has one row per stat, in display order", () => {
    expect(gameLeaderRows(players).map((r) => r.label)).toEqual([
      "PIR",
      "PTS",
      "OREB",
      "DREB",
      "REB",
      "AST",
      "STL",
      "BLK",
      "TO",
      "2P%",
      "3P%",
      "FT%",
    ]);
  });

  it("marks the better side; fewer turnovers is better", () => {
    expect(rows.pts.better).toBe("home");
    expect(rows.to.better).toBe("away");
  });

  it("has no better side when a side has no leader", () => {
    expect(rows["2p"]).toMatchObject({ home: null, away: null, better: null });
  });
});

describe("teamComparison", () => {
  const home = statRow(
    [
      line({ twoMade: 10, twoAttempted: 20, threeMade: 5, threeAttempted: 10 }),
      line({ ftMade: 3, ftAttempted: 4, turnovers: 8, foulsCommitted: 20, pir: 70 }),
    ],
    "totals",
  )!;
  const away = statRow(
    [
      line({
        twoMade: 12,
        twoAttempted: 20,
        threeMade: 0,
        threeAttempted: 0,
        turnovers: 12,
      }),
    ],
    "totals",
  )!;
  const rows = Object.fromEntries(teamComparison(home, away).map((r) => [r.label, r]));

  it("shows shooting as made/attempted with the percentage from the sums", () => {
    expect(rows["Field goals"]).toMatchObject({
      home: 50,
      away: 60,
      homeText: "15/30 · 50.0%",
      awayText: "12/20 · 60.0%",
      better: "away",
      percent: true,
    });
    expect(rows["3-pointers"]).toMatchObject({
      away: null,
      awayText: "0/0 · —",
      better: null,
    });
  });

  it("treats fewer turnovers and fouls as better", () => {
    expect(rows["Turnovers"].better).toBe("home");
    expect(rows["Fouls"].better).toBe("away");
    expect(rows["PIR"].better).toBe("home");
  });

  it("has no better side on a tie", () => {
    expect(rows["Steals"].better).toBeNull();
  });
});

describe("matchInfo", () => {
  const base = {
    played: true,
    venue: "SUNEL ARENA",
    audience: 6337,
    capacity: 8300,
    referees: ["Juan Carlos Garcia", "Alberto Baena", "Maxime Boubert"],
  };

  it("shows arena, attendance against capacity and referees after a game", () => {
    expect(matchInfo(base)).toEqual([
      { label: "Arena", lines: ["SUNEL ARENA"] },
      { label: "Attendance", lines: ["6,337 / 8,300"] },
      {
        label: "Referees",
        lines: ["Juan Carlos Garcia", "Alberto Baena", "Maxime Boubert"],
      },
    ]);
  });

  it("keeps a sold-out crowd above capacity as the API reports it", () => {
    const facts = matchInfo({ ...base, audience: 19073, capacity: 18500 });
    expect(facts[1]).toEqual({ label: "Attendance", lines: ["19,073 / 18,500"] });
  });

  it("shows attendance alone when the capacity is unknown", () => {
    expect(matchInfo({ ...base, capacity: null })[1]).toEqual({
      label: "Attendance",
      lines: ["6,337"],
    });
  });

  it("falls back to capacity when a played game has no attendance", () => {
    expect(matchInfo({ ...base, audience: null })[1]).toEqual({
      label: "Capacity",
      lines: ["8,300"],
    });
  });

  it("before a game shows arena and capacity, referees only once published", () => {
    const future = { ...base, played: false, audience: null, referees: [] };
    expect(matchInfo(future)).toEqual([
      { label: "Arena", lines: ["SUNEL ARENA"] },
      { label: "Capacity", lines: ["8,300"] },
    ]);
    expect(matchInfo({ ...future, referees: ["Alberto Baena"] })).toContainEqual({
      label: "Referees",
      lines: ["Alberto Baena"],
    });
  });

  it("is empty when nothing is known", () => {
    expect(
      matchInfo({
        played: false,
        venue: null,
        audience: null,
        capacity: null,
        referees: [],
      }),
    ).toEqual([]);
  });
});
