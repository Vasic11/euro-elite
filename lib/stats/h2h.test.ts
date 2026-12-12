import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import {
  canonicalClub,
  type HistoryGame,
  historyCodes,
  mergeHeadToHead,
  pairKey,
  phaseLabel,
  summarizePair,
  summarizePairs,
} from "./h2h";

function past(
  season: string,
  gameCode: number,
  date: string,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  phase = "RS",
): HistoryGame {
  return {
    season,
    gameCode,
    phase,
    stage: null,
    date: `${date}T18:00:00.000Z`,
    home,
    away,
    homeScore,
    awayScore,
  };
}

const club = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});

function scheduled(
  gameCode: number,
  date: string,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  played = true,
): ScheduledGame {
  return {
    gameCode,
    round: 1,
    phase: "RS",
    date: `${date}T18:00:00.000Z`,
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

const CURRENT = ["MAD", "BAR", "ULK", "TEL", "IST"];

describe("canonicalClub", () => {
  it("keeps a code without an alias in every season", () => {
    expect(canonicalClub("MAD", "E2000")).toBe("MAD");
    expect(canonicalClub("MAD", "E2026")).toBe("MAD");
  });

  it("tells Ülkerspor (ULK until 2005-06) from Fenerbahçe (ULK since 2006-07)", () => {
    expect(canonicalClub("ULK", "E2001")).toBe("ULK-ULKERSPOR");
    expect(canonicalClub("ULK", "E2005")).toBe("ULK-ULKERSPOR");
    expect(canonicalClub("ULK", "E2006")).toBe("ULK");
    expect(canonicalClub("ULK", "E2026")).toBe("ULK");
  });
});

describe("pairKey", () => {
  it("is the same in both directions", () => {
    expect(pairKey("MAD", "BAR")).toBe("BAR|MAD");
    expect(pairKey("BAR", "MAD")).toBe("BAR|MAD");
  });
});

describe("summarizePairs", () => {
  it("counts wins whoever was at home, overtime and forfeits by final score", () => {
    const pairs = summarizePairs(
      [
        past("E2020", 1, "2020-10-01", "MAD", "BAR", 80, 70),
        past("E2020", 2, "2021-02-01", "BAR", "MAD", 90, 85), // overtime: final score decides
        past("E2021", 3, "2021-11-01", "BAR", "MAD", 70, 75),
        past("E2003", 4, "2004-01-01", "TEL", "BAR", 20, 0), // forfeit
      ],
      CURRENT,
    );
    expect(pairs["BAR|MAD"]).toMatchObject({
      wins: { MAD: 2, BAR: 1 },
      total: 3,
      firstSeason: "E2020",
    });
    expect(pairs["BAR|TEL"].wins).toEqual({ BAR: 0, TEL: 1 });
  });

  it("does not credit Fenerbahçe with Ülkerspor's games", () => {
    const pairs = summarizePairs(
      [
        past("E2003", 1, "2003-11-01", "ULK", "TEL", 60, 80), // Ülkerspor
        past("E2005", 2, "2005-11-01", "TEL", "ULK", 90, 70), // Ülkerspor
        past("E2010", 3, "2010-11-01", "ULK", "TEL", 85, 80), // Fenerbahçe
      ],
      CURRENT,
    );
    expect(pairs["TEL|ULK"]).toMatchObject({
      wins: { ULK: 1, TEL: 0 },
      total: 1,
      firstSeason: "E2010",
    });
  });

  it("drops games with a club that is not in the league now", () => {
    const pairs = summarizePairs(
      [past("E2010", 1, "2010-11-01", "CSK", "MAD", 80, 70)],
      CURRENT,
    );
    expect(pairs).toEqual({});
  });

  it("keeps the latest meetings, newest first", () => {
    const games = [1, 2, 3, 4, 5].map((n) =>
      past(`E201${n}`, n, `201${n}-11-01`, "MAD", "BAR", 80, 70),
    );
    const { recent } = summarizePairs(games, CURRENT, 3)["BAR|MAD"];
    expect(recent.map((g) => g.gameCode)).toEqual([5, 4, 3]);
  });
});

describe("historyCodes", () => {
  it("is the code itself when no alias turns into it", () => {
    expect(historyCodes("MAD")).toEqual(["MAD"]);
    // ULK's alias maps ULK to Ülkerspor, not another code to ULK.
    expect(historyCodes("ULK")).toEqual(["ULK"]);
  });
});

describe("summarizePair", () => {
  it("matches summarizePairs for the pair, from games of only those two codes", () => {
    const games = [
      past("E2020", 1, "2020-10-01", "MAD", "BAR", 80, 70),
      past("E2021", 2, "2021-11-01", "BAR", "MAD", 70, 75),
    ];
    expect(summarizePair(games, "MAD", "BAR")).toEqual(
      summarizePairs(games, CURRENT)["BAR|MAD"],
    );
    expect(summarizePair(games, "BAR", "MAD")).toEqual(
      summarizePair(games, "MAD", "BAR"),
    );
  });

  it("keeps Ülkerspor's games away from Fenerbahçe (alias pair)", () => {
    // What the per-pair query returns for TEL|ULK: every game of the codes
    // ULK and TEL, Ülkerspor's (ULK until E2005) included.
    const games = [
      past("E2003", 1, "2003-11-01", "ULK", "TEL", 60, 80), // Ülkerspor
      past("E2005", 2, "2005-11-01", "TEL", "ULK", 90, 70), // Ülkerspor
      past("E2010", 3, "2010-11-01", "ULK", "TEL", 85, 80), // Fenerbahçe
      past("E2012", 4, "2013-01-10", "TEL", "ULK", 77, 79), // Fenerbahçe
    ];
    expect(summarizePair(games, "ULK", "TEL")).toMatchObject({
      wins: { ULK: 2, TEL: 0 },
      total: 2,
      firstSeason: "E2010",
    });
    expect(summarizePair(games, "ULK", "TEL")?.recent.map((g) => g.gameCode)).toEqual([
      4, 3,
    ]);
  });

  it("is null when the pair never met (or only Ülkerspor did)", () => {
    expect(summarizePair([], "MAD", "BAR")).toBeNull();
    expect(
      summarizePair([past("E2004", 1, "2004-11-01", "ULK", "TEL", 60, 80)], "ULK", "TEL"),
    ).toBeNull();
  });
});

describe("mergeHeadToHead", () => {
  const history = summarizePairs(
    [
      past("E2024", 10, "2024-12-01", "BAR", "MAD", 90, 80),
      past("E2025", 20, "2026-05-22", "MAD", "BAR", 78, 71, "FF"),
    ],
    CURRENT,
  )["BAR|MAD"];

  const schedule = [
    scheduled(5, "2026-10-10", "BAR", "MAD", 70, 85), // played this season
    scheduled(9, "2026-11-14", "MAD", "BAR", 85, 80), // the game on the page
    scheduled(30, "2027-03-14", "BAR", "MAD", 0, 0, false), // not played yet
    scheduled(6, "2026-10-12", "MAD", "IST", 90, 70), // another pair
  ];

  const merge = (gameCode: number) =>
    mergeHeadToHead({
      history,
      schedule,
      home: "MAD",
      away: "BAR",
      gameCode,
      season: "E2026",
    });

  it("adds this season's played meetings, never the game itself", () => {
    const h2h = merge(9);
    expect(h2h.home).toEqual({ code: "MAD", wins: 2 });
    expect(h2h.away).toEqual({ code: "BAR", wins: 1 });
    expect(h2h.total).toBe(3);
    expect(h2h.firstSeason).toBe("E2024");
    expect(h2h.recent.map((g) => [g.gameCode, g.thisSeason])).toEqual([
      [5, true],
      [20, false],
      [10, false],
    ]);
  });

  it("lists the unplayed meetings of this season as upcoming", () => {
    expect(merge(9).upcoming.map((g) => g.gameCode)).toEqual([30]);
  });

  it("works without history (backfill not run, or first meeting ever)", () => {
    const fresh = mergeHeadToHead({
      history: undefined,
      schedule,
      home: "MAD",
      away: "IST",
      gameCode: 99,
      season: "E2026",
    });
    expect(fresh).toMatchObject({ total: 1, firstSeason: "E2026" });

    const never = mergeHeadToHead({
      history: undefined,
      schedule: [],
      home: "MAD",
      away: "TEL",
      gameCode: 1,
      season: "E2026",
    });
    expect(never).toMatchObject({
      total: 0,
      firstSeason: null,
      recent: [],
      upcoming: [],
    });
  });
});

describe("phaseLabel", () => {
  it("names phases and Final Four games", () => {
    expect(phaseLabel("RS", null)).toBe("Regular season");
    expect(phaseLabel("TS", null)).toBe("Top 16");
    expect(phaseLabel("PO", null)).toBe("Playoffs");
    expect(phaseLabel("FF", "final")).toBe("Final Four · Final");
    expect(phaseLabel("FF", "third")).toBe("Final Four · 3rd place");
    expect(phaseLabel("FF", null)).toBe("Final Four");
    expect(phaseLabel("XX", null)).toBe("XX");
  });
});
