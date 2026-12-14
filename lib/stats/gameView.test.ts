import { describe, expect, it } from "vitest";

import { type DetailedBoxLine, statRow } from "./boxScore";
import type { GamePlayerLine } from "./game";
import { teamComparison } from "./gameCenter";
import {
  BOX_GROUPS,
  bestOnTeam,
  boxCell,
  daysUntil,
  overviewComparison,
  periodHeaders,
  relativeDayLabel,
  teamStatSections,
} from "./gameView";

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

const player = (
  personCode: string,
  isHome: boolean,
  overrides: Partial<DetailedBoxLine> = {},
): GamePlayerLine => ({
  personCode,
  name: personCode,
  dorsal: null,
  isHome,
  line: line(overrides),
});

describe("bestOnTeam", () => {
  const players = [
    player("A", true, { pir: 10 }),
    player("B", true, { pir: 25 }),
    player("C", true, { pir: 10, seconds: 300 }),
    player("D", true, { pir: 40, seconds: 0 }),
    player("E", false, { pir: 50 }),
  ];

  it("takes the side's top players by PIR, only those who played", () => {
    expect(bestOnTeam(players, true).map((p) => p.personCode)).toEqual(["B", "C"]);
  });

  it("breaks ties with fewer minutes, then name", () => {
    expect(bestOnTeam(players, true, 3).map((p) => p.personCode)).toEqual([
      "B",
      "C",
      "A",
    ]);
  });

  it("returns nothing without a box score", () => {
    expect(bestOnTeam([], false)).toEqual([]);
  });
});

describe("teamStatSections", () => {
  const home = statRow([line({ twoMade: 5, twoAttempted: 9, turnovers: 4 })], "totals")!;
  const away = statRow(
    [line({ threeMade: 3, threeAttempted: 8, turnovers: 2 })],
    "totals",
  )!;

  it("keeps every row of the team comparison, in order", () => {
    const sections = teamStatSections(home, away);
    expect(sections.map((s) => s.title)).toEqual(["Shooting", "Other"]);
    expect(sections.flatMap((s) => s.rows)).toEqual(teamComparison(home, away));
  });

  it("puts the four shooting rows first", () => {
    const [shooting, other] = teamStatSections(home, away);
    expect(shooting.rows.map((r) => r.label)).toEqual([
      "Field goals",
      "2-pointers",
      "3-pointers",
      "Free throws",
    ]);
    expect(other.rows.map((r) => r.label)).toContain("PIR");
    expect(other.rows.map((r) => r.label)).toContain("Defensive rebounds");
  });

  it("gives the short overview comparison", () => {
    const rows = overviewComparison(home, away);
    expect(rows.map((r) => r.label)).toEqual([
      "Field goals",
      "Total rebounds",
      "Assists",
      "Turnovers",
    ]);
    // Fewer turnovers is better.
    expect(rows[3].better).toBe("away");
  });
});

describe("BOX_GROUPS", () => {
  // The columns of the desktop box score (`StatTable`, variant "games").
  const DESKTOP = [
    "min",
    "pts",
    "2ma",
    "2p",
    "3ma",
    "3p",
    "fma",
    "fp",
    "or",
    "dr",
    "tr",
    "ast",
    "stl",
    "to",
    "fv",
    "ag",
    "cm",
    "rv",
    "pm",
    "pir",
  ];
  const SHOOTING: Record<string, string[]> = {
    "2fg": ["2ma", "2p"],
    "3fg": ["3ma", "3p"],
    ft: ["fma", "fp"],
  };

  it("together hold every column of the desktop table", () => {
    const shown = new Set(
      BOX_GROUPS.flatMap((g) => g.columns).flatMap((c) => SHOOTING[c] ?? [c]),
    );
    expect([...shown].toSorted()).toEqual(DESKTOP.toSorted());
  });

  it("never repeats a column inside a group", () => {
    for (const group of BOX_GROUPS) {
      expect(new Set(group.columns).size).toBe(group.columns.length);
    }
  });
});

describe("boxCell", () => {
  const row = statRow(
    [
      line({
        seconds: 1234,
        points: 17,
        twoMade: 6,
        twoAttempted: 8,
        threeMade: 0,
        threeAttempted: 0,
        plusMinus: 7,
      }),
    ],
    "totals",
  )!;

  it("formats minutes, shooting and plus-minus", () => {
    expect(boxCell(row, "min")).toEqual({ text: "20:34", pct: null });
    expect(boxCell(row, "pts")).toEqual({ text: "17", pct: null });
    expect(boxCell(row, "2fg")).toEqual({ text: "6-8", pct: "75.0%" });
    expect(boxCell(row, "3fg")).toEqual({ text: "0-0", pct: "—" });
    expect(boxCell(row, "pm")).toEqual({ text: "+7", pct: null });
  });

  it("writes averages with one decimal", () => {
    const avg = statRow(
      [
        line({ points: 17, twoMade: 6, twoAttempted: 8, plusMinus: 7 }),
        line({ points: 10, twoMade: 3, twoAttempted: 7, plusMinus: -2 }),
      ],
      "averages",
    )!;
    expect(boxCell(avg, "pts")).toEqual({ text: "13.5", pct: null });
    expect(boxCell(avg, "2fg")).toEqual({ text: "4.5-7.5", pct: "60.0%" });
    expect(boxCell(avg, "pm")).toEqual({ text: "+2.5", pct: null });
    expect(boxCell(avg, "min")).toEqual({ text: "10:00", pct: null });
  });
});

describe("periodHeaders", () => {
  it("labels quarters and overtimes", () => {
    expect(periodHeaders(4)).toEqual(["Q1", "Q2", "Q3", "Q4"]);
    expect(periodHeaders(5)).toEqual(["Q1", "Q2", "Q3", "Q4", "OT"]);
    expect(periodHeaders(6).slice(4)).toEqual(["OT1", "OT2"]);
  });
});

describe("daysUntil", () => {
  it("counts Belgrade calendar days", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    expect(daysUntil("2026-12-12T19:00:00Z", now)).toBe(0);
    expect(daysUntil("2026-12-13T19:00:00Z", now)).toBe(1);
    // 23:30 UTC is already the next day in Belgrade.
    expect(daysUntil("2026-12-12T23:30:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-20T19:00:00Z", now)).toBe(8);
    expect(daysUntil("2026-12-10T19:00:00Z", now)).toBe(-2);
  });

  it("reads as a label", () => {
    expect(relativeDayLabel(0)).toBe("Today");
    expect(relativeDayLabel(1)).toBe("Tomorrow");
    expect(relativeDayLabel(4)).toBe("in 4 days");
    expect(relativeDayLabel(-1)).toBeNull();
  });
});
