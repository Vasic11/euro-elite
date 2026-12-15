import { describe, expect, it } from "vitest";

import sample from "./__fixtures__/season-sample.json";
import { compactSeason, expandSeason, fromTable, toTable } from "./seasonCache";
import { DETAIL_TOTAL_KEYS, type SeasonData } from "./types";

// Real E2026 data (DEV database): 4 clubs, their roster (a player who moved
// from DUB to BAS, coaches, missing photos), games among them, totals, squads.
const season = sample as SeasonData;

const club = (code: string) => ({
  code,
  name: `${code} club`,
  shortName: code,
  crestUrl: null,
});

describe("toTable / fromTable", () => {
  it("writes the keys once and reads the same rows back", () => {
    const rows = [
      { a: 1, b: null },
      { a: 2, b: "x" },
    ];
    const table = toTable(rows, ["a", "b"]);
    expect(table).toEqual({
      columns: ["a", "b"],
      rows: [
        [1, null],
        [2, "x"],
      ],
    });
    expect(fromTable(table)).toEqual(rows);
  });
});

describe("compactSeason / expandSeason", () => {
  it("gives back exactly the same season (round trip on real data)", () => {
    expect(season.schedule.length).toBeGreaterThan(0);
    expect(season.roster.length).toBeGreaterThan(0);
    const compact = compactSeason(season);
    expect(compact.extraClubs).toEqual([]);
    expect(expandSeason(compact)).toEqual(season);
  });

  it("keeps the detailed totals columns with their real values", () => {
    const back = expandSeason(JSON.parse(JSON.stringify(compactSeason(season))));
    for (const key of DETAIL_TOTAL_KEYS) {
      // Real data: every column has values, not just zeros.
      expect(season.totals.some((t) => t[key] !== 0)).toBe(true);
      expect(back.totals.map((t) => t[key])).toEqual(season.totals.map((t) => t[key]));
    }
    // +/- can be negative and must stay so.
    expect(back.totals.some((t) => t.plusMinus < 0)).toBe(true);
  });

  it("survives JSON, the way the cache stores it", () => {
    const stored = JSON.parse(JSON.stringify(compactSeason(season)));
    expect(expandSeason(stored)).toEqual(season);
  });

  it("is much smaller than the full form", () => {
    const full = JSON.stringify(season).length;
    const compact = JSON.stringify(compactSeason(season)).length;
    expect(compact).toBeLessThan(full / 2);
  });

  it("keeps a club that is in the schedule or roster but not in clubs", () => {
    const [first] = season.schedule;
    const [entry] = season.roster;
    const withStranger: SeasonData = {
      ...season,
      schedule: [{ ...first, away: club("XYZ") }, ...season.schedule.slice(1)],
      roster: [{ ...entry, club: club("QQQ") }, ...season.roster.slice(1)],
    };
    const compact = compactSeason(withStranger);
    expect(compact.clubs).toEqual(season.clubs);
    expect(compact.extraClubs.map((c) => c.code)).toEqual(["XYZ", "QQQ"]);
    expect(expandSeason(compact)).toEqual(withStranger);
  });

  it("refuses one code with two different clubs instead of keeping either", () => {
    const [first] = season.schedule;
    const renamed = { ...first.home, name: "Someone else" };
    expect(() =>
      compactSeason({ ...season, schedule: [{ ...first, home: renamed }] }),
    ).toThrow(/different details/);
  });

  it("throws on a club code it cannot resolve, never drops the game", () => {
    const compact = compactSeason(season);
    const broken = {
      ...compact,
      schedule: {
        ...compact.schedule,
        rows: compact.schedule.rows.map((row) =>
          compact.schedule.columns.map((c, i) => (c === "homeCode" ? "NOPE" : row[i])),
        ),
      },
    };
    expect(() => expandSeason(broken)).toThrow(/unknown club NOPE/);
  });

  it("handles an empty season (before the first sync)", () => {
    const empty: SeasonData = {
      clubs: [],
      roster: [],
      schedule: [],
      totals: [],
      squads: [],
    };
    expect(expandSeason(compactSeason(empty))).toEqual(empty);
  });
});
