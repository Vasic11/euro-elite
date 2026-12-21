import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import {
  type FeaturedGame,
  countdownLabel,
  featuredReason,
  currentRound,
  featuredCandidates,
  gameOfTheRound,
  meetingsLine,
  pickFeatured,
  roundSummaries,
  seasonProgress,
  tipOff,
  toFeaturedGame,
} from "./homeView";
import { computeStandings } from "./standings";

const HOUR = 3_600_000;

const team = (code: string): TeamSummary => ({
  code,
  name: `${code} full`,
  shortName: code,
  crestUrl: null,
});

let nextCode = 1;
function game(
  round: number,
  date: string,
  home: string,
  away: string,
  score: [number, number] | null = null,
  phase = "RS",
): ScheduledGame {
  return {
    gameCode: nextCode++,
    round,
    phase,
    date,
    played: score != null,
    home: team(home),
    away: team(away),
    homeScore: score?.[0] ?? 0,
    awayScore: score?.[1] ?? 0,
    homeRegulation: score?.[0] ?? 0,
    awayRegulation: score?.[1] ?? 0,
    overtime: false,
  };
}

/**
 * Round 1 played (A > B > C > D in the table), round 2 on Tue/Wed 15–16 Dec,
 * round 3 on Tue 22 Dec.
 */
function season(round2Played: [number, number] | null = null) {
  const schedule = [
    game(1, "2026-12-08T18:00:00Z", "A", "D", [90, 70]),
    game(1, "2026-12-08T19:00:00Z", "B", "C", [80, 79]),
    game(2, "2026-12-15T18:00:00Z", "A", "B", round2Played),
    game(2, "2026-12-16T18:00:00Z", "C", "D"),
    game(3, "2026-12-22T18:00:00Z", "A", "C"),
    game(3, "2026-12-22T19:00:00Z", "B", "D"),
  ];
  const standings = computeStandings(schedule);
  const rounds = roundSummaries(schedule);
  const candidates = featuredCandidates(schedule, standings);
  const lastRound = schedule
    .filter((g) => g.round === 1)
    .map((g) => toFeaturedGame(g, schedule, standings));
  return {
    schedule,
    standings,
    rounds,
    candidates,
    gameOfRound: gameOfTheRound(lastRound),
  };
}

const at = (iso: string) => Date.parse(iso);

describe("currentRound", () => {
  it("is the round in progress when some of its games are played", () => {
    const { rounds } = season([85, 80]);
    expect(currentRound(rounds, at("2026-12-16T10:00:00Z"))).toBe(2);
  });

  it("is the next round when it starts in less than 24 h", () => {
    const { rounds } = season();
    expect(currentRound(rounds, at("2026-12-14T19:00:00Z"))).toBe(2);
  });

  it("stays on the completed round while the next one is more than 24 h away", () => {
    const { rounds } = season();
    expect(currentRound(rounds, at("2026-12-10T12:00:00Z"))).toBe(1);
  });

  it("is the first round before the season, however far away", () => {
    const rounds = roundSummaries([game(1, "2027-10-01T18:00:00Z", "A", "B")]);
    expect(currentRound(rounds, at("2027-08-01T00:00:00Z"))).toBe(1);
  });

  it("is null for an empty schedule", () => {
    expect(currentRound([], 0)).toBeNull();
  });
});

describe("seasonProgress", () => {
  it("counts games played in the round and names the next game day", () => {
    const { rounds, candidates } = season([85, 80]);
    const p = seasonProgress(
      rounds,
      candidates.map((g) => g.date),
      at("2026-12-16T10:00:00Z"),
    );
    expect(p.title).toBe("Round 2 of 3");
    expect(p.status).toBe("1 of 2 games played");
    expect(p.next).toBe("Wed 16 Dec");
    // 3 of 6 regular-season games played; later phases not scheduled yet
    expect(p.segments.map((s) => [s.phase, s.fill])).toEqual([
      ["RS", 0.5],
      ["PI", 0],
      ["PO", 0],
      ["FF", 0],
    ]);
  });

  it('says "Round complete" between rounds', () => {
    const { rounds, candidates } = season();
    const p = seasonProgress(
      rounds,
      candidates.map((g) => g.date),
      at("2026-12-10T12:00:00Z"),
    );
    expect(p.title).toBe("Round 1 of 3");
    expect(p.status).toBe("Round complete");
    expect(p.next).toBe("Tue 15 Dec");
  });

  it("puts a tip-off after midnight in Belgrade (but not UTC) on the Belgrade day", () => {
    // 23:30 UTC on Wed 16 Dec is 00:30 on Thu 17 Dec in Belgrade
    const rounds = roundSummaries([game(1, "2026-12-16T23:30:00Z", "A", "B")]);
    const p = seasonProgress(
      rounds,
      ["2026-12-16T23:30:00Z"],
      at("2026-12-16T12:00:00Z"),
    );
    expect(p.next).toBe("Thu 17 Dec");
    expect(tipOff("2026-12-16T23:30:00Z")).toEqual({ day: "Thu 17 Dec", time: "00:30" });
  });

  it("uses the Belgrade day on both sides of midnight UTC", () => {
    // 22:30 UTC on 16 Dec is 23:30 on 16 Dec in Belgrade; 00:15 UTC on 17 Dec is 01:15 on 17 Dec.
    // The result never depends on the time zone of the machine running the test.
    expect(tipOff("2026-12-16T22:30:00Z")).toEqual({ day: "Wed 16 Dec", time: "23:30" });
    expect(tipOff("2026-12-17T00:15:00Z")).toEqual({ day: "Thu 17 Dec", time: "01:15" });
  });

  it("fills the play-in once the regular season is over and its games exist", () => {
    const schedule = [
      game(1, "2027-04-10T18:00:00Z", "A", "B", [80, 70]),
      game(2, "2027-04-15T18:00:00Z", "B", "A", [75, 70]),
      game(3, "2027-04-20T18:00:00Z", "A", "C", [88, 80], "PI"),
      game(3, "2027-04-21T18:00:00Z", "B", "D", null, "PI"),
    ];
    const p = seasonProgress(
      roundSummaries(schedule),
      ["2027-04-21T18:00:00Z"],
      at("2027-04-21T10:00:00Z"),
    );
    expect(p.title).toBe("Play-in, round 3");
    expect(p.status).toBe("1 of 2 games played");
    expect(p.segments.map((s) => s.fill)).toEqual([1, 0.5, 0, 0]);
  });

  it("names no next day once every game is past", () => {
    const rounds = roundSummaries([game(1, "2026-12-08T18:00:00Z", "A", "B", [1, 0])]);
    expect(seasonProgress(rounds, [], at("2026-12-20T00:00:00Z")).next).toBeNull();
  });
});

describe("pickFeatured", () => {
  it("features the round's next game, best-placed pair first, while it is in progress", () => {
    const s = season([85, 80]);
    const f = pickFeatured(s, at("2026-12-16T10:00:00Z"));
    expect(f?.kind).toBe("upcoming");
    expect(f && [f.game.home.team.code, f.game.away.team.code]).toEqual(["C", "D"]);
  });

  it("features the next round when it starts in less than 24 h", () => {
    const s = season();
    const f = pickFeatured(s, at("2026-12-14T19:00:00Z"));
    expect(f?.kind).toBe("upcoming");
    // A (1st) vs B (2nd) is the best-placed pair of round 2
    expect(f && f.game.home.team.code).toBe("A");
  });

  it("shows the game of the last round when the next one is more than 24 h away", () => {
    const s = season();
    const f = pickFeatured(s, at("2026-12-10T12:00:00Z"));
    expect(f?.kind).toBe("final");
  });

  it("goes live at tip-off and counts the other live games", () => {
    const schedule = [
      game(1, "2026-12-08T18:00:00Z", "A", "D", [90, 70]),
      game(1, "2026-12-08T18:00:00Z", "B", "C", [80, 70]),
      game(2, "2026-12-16T18:00:00Z", "D", "C"),
      game(2, "2026-12-16T18:00:00Z", "A", "B"),
    ];
    const standings = computeStandings(schedule);
    const input = {
      rounds: roundSummaries(schedule),
      candidates: featuredCandidates(schedule, standings),
      gameOfRound: null,
    };
    expect(pickFeatured(input, at("2026-12-16T17:59:00Z"))?.kind).toBe("upcoming");
    const f = pickFeatured(input, at("2026-12-16T18:30:00Z"));
    expect(f?.kind).toBe("live");
    expect(f?.kind === "live" && [f.game.home.team.code, f.moreLive]).toEqual(["A", 1]);

    // The other game already ended by the live data: no longer "+1 more live".
    const other = input.candidates.find((g) => g.home.team.code === "D")!;
    const ended = pickFeatured(
      input,
      at("2026-12-16T18:30:00Z"),
      new Set([other.gameCode]),
    );
    expect(ended?.kind === "live" && [ended.game.home.team.code, ended.moreLive]).toEqual(
      ["A", 0],
    );

    // The featured game itself ended: the one still running takes its place.
    const top = input.candidates.find((g) => g.home.team.code === "A")!;
    const swapped = pickFeatured(
      input,
      at("2026-12-16T18:30:00Z"),
      new Set([top.gameCode]),
    );
    expect(
      swapped?.kind === "live" && [swapped.game.home.team.code, swapped.moreLive],
    ).toEqual(["D", 0]);

    // Both ended: the best-placed one stays, nothing more live.
    const both = pickFeatured(
      input,
      at("2026-12-16T18:30:00Z"),
      new Set([top.gameCode, other.gameCode]),
    );
    expect(both?.kind === "live" && [both.game.home.team.code, both.moreLive]).toEqual([
      "A",
      0,
    ]);
  });

  it("stops calling a game live 3 h after tip-off if the sync never marked it played", () => {
    const s = season();
    // Round 2's first game is due at 18:00 on 15 Dec; at 21:30 it is stale,
    // so the next game of the round is featured instead.
    const f = pickFeatured(s, at("2026-12-15T21:30:00Z"));
    expect(f?.kind).toBe("upcoming");
    expect(f && f.game.home.team.code).toBe("C");
  });

  it("breaks a tie in places by the earlier tip-off", () => {
    const schedule = [
      game(1, "2026-12-08T18:00:00Z", "A", "D", [90, 70]),
      game(1, "2026-12-08T18:00:00Z", "B", "C", [80, 70]),
      // A+D and B+C: equal sums of places; B-C plays first
      game(2, "2026-12-16T19:00:00Z", "A", "D"),
      game(2, "2026-12-16T18:00:00Z", "B", "C"),
    ];
    const standings = computeStandings(schedule);
    const f = pickFeatured(
      {
        rounds: roundSummaries(schedule),
        candidates: featuredCandidates(schedule, standings),
        gameOfRound: null,
      },
      at("2026-12-16T10:00:00Z"),
    );
    expect(f && f.game.home.team.code).toBe("B");
  });

  it("picks the closest game of the round when places tie", () => {
    const schedule = [
      game(1, "2026-12-01T18:00:00Z", "A", "B", [80, 70]),
      game(1, "2026-12-01T18:00:00Z", "C", "D", [80, 70]),
      game(2, "2026-12-08T18:00:00Z", "A", "D", [90, 60]),
      game(2, "2026-12-08T18:00:00Z", "C", "B", [81, 80]),
    ];
    const standings = computeStandings(schedule);
    const games = schedule
      .filter((g) => g.round === 2)
      .map((g) => toFeaturedGame(g, schedule, standings));
    const sums = games.map((g) => (g.home.rank ?? 0) + (g.away.rank ?? 0));
    expect(sums[0]).toBe(sums[1]);
    expect(gameOfTheRound(games)?.home.team.code).toBe("C");
  });

  it("moves from the last regular-season round to the play-in", () => {
    const schedule = [
      game(1, "2027-04-10T18:00:00Z", "A", "B", [80, 70]),
      game(1, "2027-04-10T18:00:00Z", "C", "D", [80, 70]),
      game(2, "2027-04-15T18:00:00Z", "A", "C", [80, 70]),
      game(2, "2027-04-15T18:00:00Z", "B", "D", [80, 70]),
      game(3, "2027-04-21T18:00:00Z", "C", "D", null, "PI"),
    ];
    const standings = computeStandings(schedule);
    const rounds = roundSummaries(schedule);
    const lastRound = schedule
      .filter((g) => g.round === 2)
      .map((g) => toFeaturedGame(g, schedule, standings));
    const input = {
      rounds,
      candidates: featuredCandidates(schedule, standings),
      gameOfRound: gameOfTheRound(lastRound),
    };
    // Days before the play-in: the last regular-season round's best game
    const before = pickFeatured(input, at("2027-04-18T12:00:00Z"));
    expect(before?.kind).toBe("final");
    expect(before?.game.round).toBe(2);
    // Within 24 h: the play-in game
    const soon = pickFeatured(input, at("2027-04-21T10:00:00Z"));
    expect(soon?.kind).toBe("upcoming");
    expect(soon?.game.phase).toBe("PI");
  });

  it("is null with nothing to show", () => {
    expect(pickFeatured({ rounds: [], candidates: [], gameOfRound: null }, 0)).toBeNull();
  });
});

describe("featured card text", () => {
  it("counts down in minutes, hours, then days", () => {
    const iso = "2026-12-17T19:00:00Z";
    expect(countdownLabel(iso, at(iso) - 20 * 60_000)).toBe("in 20 min");
    expect(countdownLabel(iso, at(iso) - 20 * HOUR - 5 * 60_000)).toBe("in 20 h");
    expect(countdownLabel(iso, at("2026-12-14T19:00:00Z"))).toBe("in 3 days");
    expect(countdownLabel(iso, at(iso) + 1)).toBe("Starting now");
  });

  it("describes this season's earlier meetings from the winner's side", () => {
    const schedule = [
      game(1, "2026-12-01T18:00:00Z", "B", "A", [85, 78]),
      game(2, "2026-12-16T18:00:00Z", "A", "B"),
    ];
    const standings = computeStandings(schedule);
    const g: FeaturedGame = toFeaturedGame(schedule[1], schedule, standings);
    expect(meetingsLine(g)).toBe("B won 85–78 in round 1");
    expect(meetingsLine({ ...g, meetings: [] })).toBe("First meeting this season");
  });
});

describe("featuredReason", () => {
  const sideOf = (code: string, rank: number | null, winStreak = 0) => ({
    team: team(code),
    rank,
    wins: 0,
    losses: 0,
    form: [],
    winStreak,
  });

  it("calls a listed rivalry a derby, whichever club is at home, before anything else", () => {
    expect(featuredReason({ home: sideOf("PAN", 2), away: sideOf("OLY", 1) })).toBe(
      "Derby",
    );
    expect(featuredReason({ home: sideOf("PAR", 7, 6), away: sideOf("RED", 9) })).toBe(
      "Derby",
    );
  });

  it("names a top-4 clash when both clubs are in the top 4", () => {
    expect(featuredReason({ home: sideOf("ULK", 4), away: sideOf("PAM", 3, 9) })).toBe(
      "Top-4 clash",
    );
  });

  it("names the longer win streak of 5 or more", () => {
    expect(
      featuredReason({ home: sideOf("MUN", 15, 5), away: sideOf("PAM", 3, 9) }),
    ).toBe("W9 streak");
    expect(featuredReason({ home: sideOf("MUN", 15, 4), away: sideOf("PAM", 3) })).toBe(
      "3rd vs 15th",
    );
  });

  it("falls back to the places, better first, or nothing before the table", () => {
    expect(featuredReason({ home: sideOf("RED", 9), away: sideOf("BAS", 1) })).toBe(
      "1st vs 9th",
    );
    expect(
      featuredReason({ home: sideOf("RED", null), away: sideOf("BAS", null) }),
    ).toBeNull();
  });
});
