import { describe, expect, it } from "vitest";

import type { Player, Position } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import {
  clubLeaders,
  clubStatRow,
  clubTransfers,
  type DetailedClubTotals,
  groupGamesByMonth,
  rankBar,
  rankClubs,
  recentMargins,
  rosterByPosition,
  standingsWindow,
  teamRecords,
  teamSide,
  teamSplits,
  teamStatSections,
  teamTableLines,
  type TransferStint,
} from "./teamView";

const club = (code: string) => ({
  code,
  name: `${code} club`,
  shortName: code,
  crestUrl: null,
});

const totals = (over: Partial<DetailedClubTotals>): DetailedClubTotals => ({
  playerCode: "P1",
  teamCode: "PAR",
  squadGames: 2,
  games: 2,
  lastSquadDate: null,
  seconds: 2400,
  points: 20,
  twoMade: 6,
  twoAttempted: 10,
  threeMade: 2,
  threeAttempted: 4,
  ftMade: 2,
  ftAttempted: 2,
  rebounds: 8,
  assists: 4,
  steals: 2,
  blocks: 1,
  turnovers: 3,
  pir: 24,
  starts: 1,
  offRebounds: 2,
  defRebounds: 6,
  blocksAgainst: 1,
  foulsCommitted: 5,
  foulsDrawn: 6,
  plusMinus: -7,
  ...over,
});

const player = (code: string, over: Partial<Player> = {}): Player => ({
  code,
  name: `Player ${code}`,
  jerseyNumber: null,
  position: null,
  country: null,
  heightCm: null,
  weightKg: null,
  birthDate: null,
  imageUrl: null,
  team: club("PAR"),
  averages: null,
  missedLastGame: false,
  previousClub: null,
  outSince: null,
  ...over,
});

const game = (
  over: Partial<Omit<ScheduledGame, "home" | "away">> & { home: string; away: string },
): ScheduledGame => ({
  gameCode: 1,
  round: 1,
  phase: "RS",
  date: "2026-10-01T18:00:00.000Z",
  played: true,
  homeScore: 80,
  awayScore: 70,
  homeRegulation: 80,
  awayRegulation: 70,
  overtime: false,
  ...over,
  home: club(over.home),
  away: club(over.away),
});

describe("clubStatRow", () => {
  it("gives totals as they are and averages per game played", () => {
    const t = totals({});
    expect(clubStatRow(t, "totals")?.values.plusMinus).toBe(-7);
    const avg = clubStatRow(t, "averages")!;
    expect(avg.values.points).toBe(10);
    expect(avg.values.offRebounds).toBe(1);
    expect(avg.values.plusMinus).toBe(-3.5);
    expect(avg.starts).toBe(1);
    expect(avg.twoPct).toBe(60);
  });

  it("is null when he has not played for the club", () => {
    expect(clubStatRow(totals({ games: 0 }), "averages")).toBeNull();
  });
});

describe("rosterByPosition", () => {
  it("groups by position, sorts by number and uses only this club's games", () => {
    const players = [
      player("A", { position: "Guard", jerseyNumber: "11" }),
      player("B", { position: "Guard", jerseyNumber: "3" }),
      player("C", { position: "Center" as Position }),
      player("D", { position: "Forward", team: club("RED") }),
    ];
    const groups = rosterByPosition(
      players,
      [
        totals({ playerCode: "A", teamCode: "RED", games: 10, points: 100 }),
        totals({ playerCode: "A", teamCode: "PAR", games: 2, points: 30 }),
      ],
      "PAR",
    );
    expect(groups.map((g) => g.title)).toEqual(["Guards", "Centers"]);
    expect(groups[0].rows.map((r) => r.player.code)).toEqual(["B", "A"]);
    const a = groups[0].rows[1];
    expect(a.averages?.games).toBe(2);
    expect(a.averages?.values.points).toBe(15);
    expect(groups[0].rows[0].averages).toBeNull();
  });
});

describe("teamSide / groupGamesByMonth", () => {
  it("reads a game from the club's side", () => {
    const g = game({ home: "RED", away: "PAR", homeScore: 70, awayScore: 85 });
    expect(teamSide(g, "PAR")).toMatchObject({
      isHome: false,
      teamScore: 85,
      opponentScore: 70,
      won: true,
    });
    expect(teamSide(g, "PAR").opponent.code).toBe("RED");
  });

  it("groups by the Belgrade month, also across the new year", () => {
    const months = groupGamesByMonth([
      game({ home: "A", away: "B", gameCode: 1, date: "2026-12-31T23:30:00.000Z" }),
      game({ home: "A", away: "B", gameCode: 2, date: "2026-12-30T19:00:00.000Z" }),
      game({ home: "A", away: "B", gameCode: 3, date: "2026-11-05T19:00:00.000Z" }),
    ]);
    // 23:30 UTC on 31 Dec is already 1 Jan in Belgrade.
    expect(months.map((m) => [m.label, m.games.map((g) => g.gameCode)])).toEqual([
      ["January 2027", [1]],
      ["December 2026", [2]],
      ["November 2026", [3]],
    ]);
  });
});

const stint = (over: Partial<TransferStint>): TransferStint => ({
  role: "J",
  active: true,
  startDate: null,
  endDate: null,
  club: club("PAR"),
  personCode: "P1",
  name: "Player One",
  imageUrl: null,
  ...over,
});

describe("clubTransfers", () => {
  const roster: TransferStint[] = [
    // In: from RED to PAR.
    stint({
      personCode: "IN",
      club: club("RED"),
      active: false,
      startDate: 1,
      endDate: 5,
    }),
    stint({ personCode: "IN", club: club("PAR"), startDate: 6 }),
    // Out to another league club: PAR to MAD.
    stint({
      personCode: "OUT",
      club: club("PAR"),
      active: false,
      startDate: 1,
      endDate: 7,
    }),
    stint({ personCode: "OUT", club: club("MAD"), startDate: 8 }),
    // Out of the league: only PAR, no longer active.
    stint({
      personCode: "GONE",
      club: club("PAR"),
      active: false,
      startDate: 1,
      endDate: 9,
    }),
    // Stayed all season; a coach who left is not a player.
    stint({ personCode: "STAY", club: club("PAR"), startDate: 1 }),
    stint({
      personCode: "COACH",
      role: "E",
      club: club("PAR"),
      active: false,
      endDate: 4,
    }),
  ];

  it("finds arrivals and departures, with the other club when it is in the league", () => {
    const { arrivals, departures } = clubTransfers(roster, "PAR");
    expect(arrivals.map((t) => [t.personCode, t.club?.code, t.date])).toEqual([
      ["IN", "RED", 6],
    ]);
    expect(departures.map((t) => [t.personCode, t.club?.code ?? null, t.date])).toEqual([
      ["GONE", null, 9],
      ["OUT", "MAD", 7],
    ]);
  });

  it("sees the same moves from the other club", () => {
    expect(clubTransfers(roster, "RED").departures.map((t) => t.club?.code)).toEqual([
      "PAR",
    ]);
    expect(clubTransfers(roster, "MAD").arrivals.map((t) => t.club?.code)).toEqual([
      "PAR",
    ]);
  });

  it("is empty for a club without moves", () => {
    expect(clubTransfers(roster, "ZAL")).toEqual({ arrivals: [], departures: [] });
  });
});

describe("clubLeaders", () => {
  it("ranks current players by their games for this club, with a minimum of games", () => {
    const players = [
      player("A"),
      player("B"),
      player("C"),
      player("X", { team: club("RED") }),
    ];
    const leaders = clubLeaders(
      [
        totals({ playerCode: "A", games: 10, pir: 100, points: 150 }),
        // One great game is not enough to lead.
        totals({ playerCode: "B", games: 1, pir: 40, points: 40 }),
        totals({ playerCode: "C", games: 6, pir: 90, points: 60 }),
        // Another club's player, and C's games elsewhere, do not count.
        totals({ playerCode: "X", teamCode: "RED", games: 10, pir: 300 }),
        totals({ playerCode: "C", teamCode: "RED", games: 10, pir: 300 }),
      ],
      players,
      "PAR",
    );
    const byKey = Object.fromEntries(
      leaders.map((l) => [l.key, [l.player.code, l.value]]),
    );
    expect(byKey.pir).toEqual(["C", 15]);
    expect(byKey.points).toEqual(["A", 15]);
  });

  it("is empty before the club has played", () => {
    expect(clubLeaders([], [player("A")], "PAR")).toEqual([]);
  });
});

describe("rankClubs / rankBar", () => {
  it("shares a place for values equal at one decimal and skips the next", () => {
    const ranks = rankClubs([
      { code: "A", value: 80.04 },
      { code: "B", value: 80.01 },
      { code: "C", value: 75 },
      { code: "D", value: null },
    ]);
    expect([...ranks]).toEqual([
      ["A", { rank: 1, of: 3 }],
      ["B", { rank: 1, of: 3 }],
      ["C", { rank: 3, of: 3 }],
    ]);
  });

  it("puts the lowest first when fewer is better", () => {
    const ranks = rankClubs(
      [
        { code: "A", value: 14 },
        { code: "B", value: 11 },
      ],
      true,
    );
    expect(ranks.get("B")).toEqual({ rank: 1, of: 2 });
    expect(rankBar(ranks.get("B")!)).toBe(1);
    expect(rankBar(ranks.get("A")!)).toBe(0.5);
    expect(rankBar(null)).toBe(0);
  });
});

describe("teamStatSections", () => {
  const clubs = [club("PAR"), club("RED")];
  const schedule = [
    game({ gameCode: 1, home: "PAR", away: "RED", homeScore: 90, awayScore: 80 }),
    game({ gameCode: 2, home: "RED", away: "PAR", homeScore: 85, awayScore: 75 }),
    game({
      gameCode: 3,
      home: "PAR",
      away: "RED",
      played: false,
      homeScore: 0,
      awayScore: 0,
    }),
  ];
  const squads = [
    { teamCode: "PAR", gameDates: ["a", "b"], lastSquad: [] },
    { teamCode: "RED", gameDates: ["a", "b"], lastSquad: [] },
  ];
  const seasonTotals = [
    totals({ teamCode: "PAR", turnovers: 30, foulsCommitted: 40, offRebounds: 20 }),
    totals({ teamCode: "RED", turnovers: 20, foulsCommitted: 44, offRebounds: 10 }),
  ];
  const line = (mode: "averages" | "totals", section: string, key: string) =>
    teamStatSections(clubs, schedule, seasonTotals, squads, "PAR", mode)
      .find((s) => s.id === section)!
      .lines.find((l) => l.key === key)!;

  it("divides points by played games and box columns by boxed games", () => {
    expect(line("averages", "general", "points").value).toBe(82.5);
    expect(line("averages", "general", "pointsAllowed").value).toBe(82.5);
    expect(line("averages", "general", "pointDiff").value).toBe(0);
    expect(line("averages", "other", "or").value).toBe(10);
    expect(line("totals", "other", "or").value).toBe(20);
  });

  it("ranks fewer turnovers and fouls committed as better", () => {
    expect(line("averages", "other", "to").rank).toEqual({ rank: 2, of: 2 });
    expect(line("averages", "other", "cm").rank).toEqual({ rank: 1, of: 2 });
    expect(line("averages", "other", "or").rank).toEqual({ rank: 1, of: 2 });
  });

  it("gives shooting as made-attempted and a percentage from the sums", () => {
    const fg = line("averages", "shooting", "fg");
    expect(fg).toMatchObject({ made: 4, attempted: 7 });
    expect(fg.value).toBeCloseTo((8 / 14) * 100);
    expect(line("totals", "shooting", "fg")).toMatchObject({ made: 8, attempted: 14 });
  });

  it("has no values and no ranks before any game", () => {
    const empty = teamStatSections(clubs, [], [], [], "PAR", "averages");
    expect(
      empty.flatMap((s) => s.lines).every((l) => l.value === null && l.rank === null),
    ).toBe(true);
  });
});

describe("teamTableLines", () => {
  const clubs = [club("PAR"), club("RED"), club("ZAL")];
  const schedule = [
    game({ gameCode: 1, home: "PAR", away: "RED", homeScore: 90, awayScore: 80 }),
    game({ gameCode: 2, home: "RED", away: "PAR", homeScore: 85, awayScore: 75 }),
    game({ gameCode: 3, home: "PAR", away: "RED", played: false }),
  ];
  const squads = [
    { teamCode: "PAR", gameDates: ["a"], lastSquad: [] },
    { teamCode: "RED", gameDates: ["a", "b"], lastSquad: [] },
  ];
  const seasonTotals = [
    totals({ teamCode: "PAR", offRebounds: 20, threeMade: 3, threeAttempted: 9 }),
    totals({ playerCode: "P2", teamCode: "PAR", offRebounds: 4, threeMade: 3 }),
    totals({ teamCode: "RED", offRebounds: 10 }),
  ];

  it("gives every club its record, points per played game and box columns per boxed game", () => {
    const [par, red, zal] = teamTableLines(
      clubs,
      schedule,
      seasonTotals,
      squads,
      "averages",
    );
    expect([par.wins, par.losses, red.wins, red.losses]).toEqual([1, 1, 1, 1]);
    expect(par.values.points).toBe(82.5);
    expect(par.values.pointDiff).toBe(0);
    // One boxed game: the sum of both players
    expect(par.values.offRebounds).toBe(24);
    expect(red.values.offRebounds).toBe(5);
    // Percentage from the summed makes and attempts (6 of 13)
    expect(par.threePct).toBeCloseTo((6 / 13) * 100);
    expect(zal.games).toBe(0);
    expect(zal.values.points).toBeNull();
    expect(zal.threePct).toBeNull();
  });

  it("keeps sums as they are in totals", () => {
    const [par] = teamTableLines(clubs, schedule, seasonTotals, squads, "totals");
    expect(par.values.points).toBe(165);
    expect(par.values.offRebounds).toBe(24);
  });
});

describe("teamSplits", () => {
  // PAR's games, oldest first; margins from PAR's side in the comments.
  const schedule = [
    game({
      gameCode: 1,
      home: "PAR",
      away: "RED",
      homeScore: 90,
      awayScore: 85,
      date: "2026-10-01T18:00:00.000Z",
    }), // +5, close
    game({
      gameCode: 2,
      home: "MAD",
      away: "PAR",
      homeScore: 86,
      awayScore: 80,
      date: "2026-10-08T18:00:00.000Z",
    }), // -6
    game({
      gameCode: 3,
      home: "PAR",
      away: "MAD",
      homeScore: 70,
      awayScore: 85,
      date: "2026-11-02T18:00:00.000Z",
    }), // -15, big
    game({
      gameCode: 4,
      home: "ZAL",
      away: "PAR",
      homeScore: 70,
      awayScore: 84,
      date: "2026-11-09T18:00:00.000Z",
      overtime: true,
    }), // +14
    game({ gameCode: 5, home: "PAR", away: "ZAL", played: false }),
    game({ gameCode: 6, home: "RED", away: "MAD" }),
  ];
  const ranks = new Map([
    ["MAD", 2],
    ["RED", 8],
    ["ZAL", 15],
  ]);
  const groups = teamSplits(schedule, "PAR", ranks);
  const group = (id: string) => groups.find((g) => g.id === id)?.rows ?? [];
  const row = (id: string, key: string) => group(id).find((r) => r.key === key);

  it("splits by venue with win percentage and points per game", () => {
    expect(group("venue")).toEqual([
      {
        key: "home",
        label: "Home",
        games: 2,
        wins: 1,
        losses: 1,
        winPct: 50,
        pointsFor: 80,
        pointsAgainst: 85,
      },
      {
        key: "away",
        label: "Away",
        games: 2,
        wins: 1,
        losses: 1,
        winPct: 50,
        pointsFor: 82,
        pointsAgainst: 78,
      },
    ]);
  });

  it("splits by the opponent's place in the table", () => {
    expect(group("opponent").map((r) => [r.label, r.wins, r.losses])).toEqual([
      ["vs 1–6", 0, 2],
      ["vs 7–10", 1, 0],
      ["vs 11–20", 1, 0],
    ]);
  });

  it("counts exactly 5 points as close and exactly 15 as big, 6 and 14 as neither", () => {
    expect(row("margin", "close")).toMatchObject({ games: 1, wins: 1 });
    expect(row("margin", "big")).toMatchObject({ games: 1, losses: 1 });
  });

  it("has overtime, recent and month groups", () => {
    expect(row("overtime", "overtime")).toMatchObject({ games: 1, wins: 1 });
    expect(group("recent").map((r) => r.key)).toEqual(["last5"]);
    expect(group("month").map((r) => [r.label, r.games])).toEqual([
      ["October 2026", 2],
      ["November 2026", 2],
    ]);
  });

  it("leaves out empty groups: no table, no overtime, no big margin", () => {
    const ids = teamSplits([schedule[0]], "PAR").map((g) => g.id);
    expect(ids).toEqual(["venue", "margin", "recent", "month"]);
    expect(teamSplits([], "PAR")).toEqual([]);
  });

  it("adds Last 10 only with more than five games", () => {
    const many = Array.from({ length: 7 }, (_, i) =>
      game({
        gameCode: 10 + i,
        home: "PAR",
        away: "RED",
        date: `2026-10-1${i}T18:00:00.000Z`,
      }),
    );
    const recent = teamSplits(many, "PAR").find((g) => g.id === "recent")!.rows;
    expect(recent.map((r) => [r.key, r.games])).toEqual([
      ["last5", 5],
      ["last10", 7],
    ]);
  });
});

describe("teamRecords / recentMargins", () => {
  const schedule = [
    game({
      gameCode: 1,
      home: "PAR",
      away: "RED",
      homeScore: 80,
      awayScore: 70,
      date: "2026-10-01T18:00:00.000Z",
    }),
    game({
      gameCode: 2,
      home: "RED",
      away: "PAR",
      homeScore: 80,
      awayScore: 77,
      date: "2026-10-02T18:00:00.000Z",
    }),
    game({
      gameCode: 3,
      home: "PAR",
      away: "MAD",
      homeScore: 70,
      awayScore: 75,
      date: "2026-10-03T18:00:00.000Z",
    }),
    game({
      gameCode: 4,
      home: "MAD",
      away: "PAR",
      played: false,
      date: "2026-10-04T18:00:00.000Z",
    }),
  ];

  it("gives home, away, last 10, the current streak and close games", () => {
    expect(teamRecords(schedule, "PAR")).toEqual({
      home: { wins: 1, losses: 1 },
      away: { wins: 0, losses: 1 },
      lastTen: { wins: 1, losses: 2 },
      streak: { result: "L", count: 2 },
      close: { wins: 0, losses: 2 },
    });
  });

  it("has no streak before the first game", () => {
    expect(teamRecords([], "PAR").streak).toBeNull();
  });

  it("lists the last games oldest first with the margin from the club's side", () => {
    expect(
      recentMargins(schedule, "PAR", 2).map((g) => [g.game.gameCode, g.margin]),
    ).toEqual([
      [2, -3],
      [3, -5],
    ]);
  });
});

describe("standingsWindow", () => {
  const rows = ["A", "B", "C", "D", "E", "F", "G"].map((code) => ({ team: { code } }));
  const codes = (w: { rows: { team: { code: string } }[] }) =>
    w.rows.map((r) => r.team.code);

  it("takes two places above and below", () => {
    const w = standingsWindow(rows, "D");
    expect([w.offset, codes(w)]).toEqual([1, ["B", "C", "D", "E", "F"]]);
  });

  it("shifts at the top and the bottom to keep five rows", () => {
    expect(codes(standingsWindow(rows, "A"))).toEqual(["A", "B", "C", "D", "E"]);
    const last = standingsWindow(rows, "G");
    expect([last.offset, codes(last)]).toEqual([2, ["C", "D", "E", "F", "G"]]);
  });

  it("is empty for a club not in the table", () => {
    expect(standingsWindow(rows, "X")).toEqual({ offset: 0, rows: [] });
  });
});
