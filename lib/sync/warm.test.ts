import { describe, expect, it } from "vitest";

import { WARM_UPCOMING_MAX } from "@/lib/data/prerender";

import {
  EMPTY_TOUCHED,
  WARM_LIMIT,
  estimateUnits,
  isWarmingEnabled,
  warmColumns,
  warmLogLine,
  warmPaths,
  type SyncTouched,
  type TouchedGame,
} from "./warm";

const game = (over: Partial<TouchedGame> = {}): TouchedGame => ({
  gameCode: 141,
  round: 16,
  phase: "RS",
  // 20:30 UTC on Dec 11 = 21:30 in Belgrade, same day.
  utcDate: "2026-12-11T20:30:00.000Z",
  homeClubCode: "RED",
  awayClubCode: "PAN",
  ...over,
});

const GLOBALS = ["/", "/games", "/standings", "/stats", "/players", "/teams"];

describe("warmPaths", () => {
  it("warms only global pages and /mvp when no game changed", () => {
    expect(warmPaths(EMPTY_TOUCHED).map((p) => p.path)).toEqual([...GLOBALS, "/mvp"]);
  });

  it("orders global pages, games, clubs, then players", () => {
    const touched: SyncTouched = {
      games: [game(), game({ gameCode: 142, homeClubCode: "MAD", awayClubCode: "RED" })],
      players: ["012597", "011987"],
    };
    expect(warmPaths(touched)).toEqual([
      ...GLOBALS.map((path) => ({ path, kind: "global" })),
      { path: "/games/round/16", kind: "global" },
      { path: "/games/date/2026-12-11", kind: "global" },
      { path: "/mvp", kind: "mvp" },
      { path: "/mvp/2026-12", kind: "mvp" },
      { path: "/games/141", kind: "game" },
      { path: "/games/142", kind: "game" },
      { path: "/teams/red", kind: "club" },
      { path: "/teams/pan", kind: "club" },
      { path: "/teams/mad", kind: "club" },
      { path: "/players/012597", kind: "player" },
      { path: "/players/011987", kind: "player" },
    ]);
  });

  it("puts the newest game first, whatever order the sync finished in", () => {
    const paths = warmPaths({
      games: [
        game({ gameCode: 150, round: 15, utcDate: "2026-12-04T19:00:00.000Z" }),
        game({ gameCode: 174, round: 18, utcDate: "2026-12-17T19:45:00.000Z" }),
      ],
      players: [],
    }).map((p) => p.path);
    expect(paths.filter((p) => /^\/games\/(round\/)?\d+$/.test(p))).toEqual([
      "/games/round/18",
      "/games/round/15",
      "/games/174",
      "/games/150",
    ]);
  });

  it("uses the Belgrade day, not the UTC one", () => {
    // 23:30 UTC on Dec 11 is already Dec 12 in Belgrade.
    const paths = warmPaths({
      games: [game({ utcDate: "2026-12-11T23:30:00.000Z" })],
      players: [],
    }).map((p) => p.path);
    expect(paths).toContain("/games/date/2026-12-12");
  });

  it("adds an MVP month only for regular-season games inside the map", () => {
    const paths = warmPaths({
      games: [game({ phase: "PO", round: 40 })],
      players: [],
    }).map((p) => p.path);
    expect(paths.filter((p) => p.startsWith("/mvp"))).toEqual(["/mvp"]);
  });

  it("never lists a page twice", () => {
    const paths = warmPaths({
      games: [game(), game()],
      players: ["012597", "012597"],
    }).map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("cuts at the limit, dropping players first", () => {
    const players = Array.from({ length: 80 }, (_, i) => String(i).padStart(6, "0"));
    const paths = warmPaths({ games: [game()], players }, 60);
    expect(paths).toHaveLength(60);
    expect(paths.slice(0, 6).map((p) => p.path)).toEqual(GLOBALS);
    expect(paths.at(-1)).toEqual({ path: "/players/000046", kind: "player" });
  });

  it("fits an evening of two games with every player, and cuts the third's last ones", () => {
    const evening = (count: number): SyncTouched => ({
      games: Array.from({ length: count }, (_, i) =>
        game({ gameCode: 141 + i, homeClubCode: `H${i}`, awayClubCode: `A${i}` }),
      ),
      players: Array.from({ length: count * 21 }, (_, i) => String(i).padStart(6, "0")),
      upcoming: Array.from({ length: 10 }, (_, i) => 200 + i),
    });
    const two = warmPaths(evening(2));
    // 10 global and MVP + 2 games + 10 upcoming + 4 clubs + 42 players
    expect(two).toHaveLength(68);
    expect(two.filter((p) => p.kind === "player")).toHaveLength(42);
    expect(estimateUnits(two).units).toBe(8 * 20 + 2 * 28 + 12 * 22 + 4 * 20 + 42 * 23);
    const three = warmPaths(evening(3));
    expect(three).toHaveLength(WARM_LIMIT);
    expect(three.filter((p) => p.kind === "club")).toHaveLength(6);
  });

  it("puts upcoming games after the played ones and before clubs", () => {
    const paths = warmPaths({
      games: [game()],
      players: ["012597"],
      // 141 is also a played game: listed once, in its played place.
      upcoming: [151, 141, 152],
    }).map((p) => p.path);
    expect(paths.slice(-6)).toEqual([
      "/games/141",
      "/games/151",
      "/games/152",
      "/teams/red",
      "/teams/pan",
      "/players/012597",
    ]);
  });

  it(`warms at most ${WARM_UPCOMING_MAX} upcoming games, the first ones`, () => {
    const upcoming = Array.from({ length: 14 }, (_, i) => 200 + i);
    const games = warmPaths({ ...EMPTY_TOUCHED, upcoming }).filter(
      (p) => p.kind === "game",
    );
    expect(games.map((p) => p.path)).toEqual(
      upcoming.slice(0, WARM_UPCOMING_MAX).map((code) => `/games/${code}`),
    );
  });

  it("returns nothing for a limit of 0 or less", () => {
    expect(warmPaths(EMPTY_TOUCHED, 0)).toEqual([]);
    expect(warmPaths(EMPTY_TOUCHED, -5)).toEqual([]);
  });
});

describe("estimateUnits", () => {
  it("sums the estimate per kind", () => {
    const estimate = estimateUnits([
      { path: "/", kind: "global" },
      { path: "/mvp", kind: "mvp" },
      { path: "/games/1", kind: "game" },
      { path: "/teams/red", kind: "club" },
      { path: "/players/1", kind: "player" },
      { path: "/players/2", kind: "player" },
    ]);
    expect(estimate.units).toBe(20 + 28 + 22 + 20 + 23 * 2);
    expect(estimate.byKind.player).toEqual({ pages: 2, units: 46 });
    expect(estimate.byKind.global).toEqual({ pages: 1, units: 20 });
  });
});

describe("warmLogLine", () => {
  it("prints counts, time and the estimate, skipping empty kinds", () => {
    expect(
      warmLogLine({
        warmed: [
          { path: "/", kind: "global" },
          { path: "/players/1", kind: "player" },
        ],
        failed: 1,
        ms: 1234.6,
      }),
    ).toBe("[warm] warmed=2 failed=1 ms=1235 units≈43 (global 1/20, player 1/23)");
  });

  it("adds skipped pages and a gate timeout only when they happen", () => {
    expect(
      warmLogLine({
        warmed: [],
        failed: 0,
        skipped: 4,
        gateOpened: false,
        ms: 90_000,
      }),
    ).toBe("[warm] warmed=0 failed=0 skipped=4 gate=timeout ms=90000 units≈0 ()");
  });
});

describe("isWarmingEnabled", () => {
  it("is on unless set to off", () => {
    expect(isWarmingEnabled(undefined)).toBe(true);
    expect(isWarmingEnabled("")).toBe(true);
    expect(isWarmingEnabled("on")).toBe(true);
    expect(isWarmingEnabled("off")).toBe(false);
    expect(isWarmingEnabled(" OFF ")).toBe(false);
  });
});

describe("warmColumns", () => {
  it("counts failed and deadline-skipped pages as not warmed", () => {
    expect(
      warmColumns({
        warmed: [
          { path: "/", kind: "global" },
          { path: "/players/1", kind: "player" },
        ],
        failed: 1,
        skipped: 3,
        ms: 14_200.4,
      }),
    ).toEqual({ warmed: 2, warmFailed: 4, warmUnits: 43, warmMs: 14_200 });
  });
});
