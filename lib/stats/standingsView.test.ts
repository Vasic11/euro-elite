import { describe, expect, it } from "vitest";

import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import {
  bestWorstMonths,
  calendarMonths,
  formatGamesBehind,
  gamesBehind,
  marginRecords,
  monthRecords,
  shortMonthLabel,
  standingsViewData,
  streakSummary,
} from "./standingsView";

const team = (code: string): TeamSummary => ({
  code,
  name: code,
  shortName: code,
  crestUrl: null,
});
let n = 0;
/** A game on `day` ("2026-10-05"), 18:00 UTC (20:00 in Belgrade). */
function game(
  day: string,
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
    round: n,
    phase,
    date: `${day}T18:00:00Z`,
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

describe("gamesBehind", () => {
  it("is 0 for the leader, shown as a dash", () => {
    const leader = { wins: 10, losses: 2 };
    expect(gamesBehind(leader, leader)).toBe(0);
    expect(formatGamesBehind(0)).toBe("–");
  });

  it("counts half games", () => {
    // 10-2 vs 7-4: (3 + 2) / 2
    expect(gamesBehind({ wins: 10, losses: 2 }, { wins: 7, losses: 4 })).toBe(2.5);
    expect(formatGamesBehind(2.5)).toBe("2.5");
    expect(formatGamesBehind(3)).toBe("3");
  });

  it("is 0 for a club level with the leader", () => {
    expect(gamesBehind({ wins: 5, losses: 1 }, { wins: 5, losses: 1 })).toBe(0);
  });
});

describe("calendarMonths", () => {
  const schedule = [
    game("2026-10-02", "A", "B", 80, 70),
    game("2026-11-06", "B", "A", 80, 70),
    game("2026-12-04", "A", "B", 80, 70, { played: false }),
    game("2027-01-08", "B", "A", 80, 70, { played: false }),
    game("2027-05-20", "A", "B", 80, 70, { played: false, phase: "PO" }),
  ];

  it("shows months that started plus the next one", () => {
    expect(calendarMonths(schedule)).toEqual(["2026-10", "2026-11", "2026-12"]);
  });

  it("never goes past the last regular season month", () => {
    const done = schedule.map((g) => (g.phase === "RS" ? { ...g, played: true } : g));
    expect(calendarMonths(done)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
  });

  it("shows only the first month before any game", () => {
    const none = schedule.map((g) => ({ ...g, played: false }));
    expect(calendarMonths(none)).toEqual(["2026-10"]);
  });

  it("uses Belgrade time: 23:30 UTC on 31 Oct is November", () => {
    const late = {
      ...game("2026-10-31", "A", "B", 80, 70),
      date: "2026-10-31T23:30:00Z",
    };
    expect(monthRecords([late]).A).toEqual({ "2026-11": { wins: 1, losses: 0 } });
  });

  it("labels months short", () => {
    expect(shortMonthLabel("2026-09")).toBe("Sep");
    expect(shortMonthLabel("2027-04")).toBe("Apr");
  });
});

describe("monthRecords", () => {
  const schedule = [
    game("2026-10-02", "A", "B", 80, 70),
    game("2026-10-09", "B", "A", 80, 70),
    game("2026-12-04", "A", "B", 90, 70),
  ];

  it("leaves a month without games out", () => {
    const records = monthRecords(schedule);
    expect(records.A).toEqual({
      "2026-10": { wins: 1, losses: 1 },
      "2026-12": { wins: 1, losses: 0 },
    });
    expect(records.A["2026-11"]).toBeUndefined();
  });

  it("counts only home (or away) games with a venue", () => {
    expect(monthRecords(schedule, "home").A).toEqual({
      "2026-10": { wins: 1, losses: 0 },
      "2026-12": { wins: 1, losses: 0 },
    });
    expect(monthRecords(schedule, "away").A).toEqual({
      "2026-10": { wins: 0, losses: 1 },
    });
  });

  it("ignores playoff games", () => {
    const po = game("2027-05-01", "A", "B", 80, 70, { phase: "PO" });
    expect(monthRecords([...schedule, po]).A["2027-05"]).toBeUndefined();
  });
});

describe("bestWorstMonths", () => {
  it("marks the best and worst month with at least 3 games", () => {
    expect(
      bestWorstMonths({
        "2026-10": { wins: 3, losses: 1 },
        "2026-11": { wins: 1, losses: 3 },
        "2026-12": { wins: 2, losses: 0 }, // 2 games: not enough
      }),
    ).toEqual({ best: ["2026-10"], worst: ["2026-11"] });
  });

  it("marks every month tied for best", () => {
    expect(
      bestWorstMonths({
        "2026-10": { wins: 3, losses: 1 },
        "2026-11": { wins: 3, losses: 1 },
        "2026-12": { wins: 1, losses: 2 },
      }),
    ).toEqual({ best: ["2026-10", "2026-11"], worst: ["2026-12"] });
  });

  it("marks nothing when every month has the same percentage", () => {
    expect(
      bestWorstMonths({
        "2026-10": { wins: 2, losses: 1 },
        "2026-11": { wins: 4, losses: 2 },
      }),
    ).toEqual({ best: [], worst: [] });
    expect(bestWorstMonths({ "2026-10": { wins: 3, losses: 0 } })).toEqual({
      best: [],
      worst: [],
    });
  });
});

describe("marginRecords", () => {
  it("splits at 5 and 15 points of the final score", () => {
    const records = marginRecords([
      game("2026-10-01", "A", "B", 80, 75), // A by 5: close
      game("2026-10-02", "A", "B", 80, 74), // A by 6: mid
      game("2026-10-03", "B", "A", 80, 66), // B by 14: mid
      game("2026-10-04", "B", "A", 80, 65), // B by 15: big
    ]);
    expect(records.A).toEqual({
      close: { wins: 1, losses: 0 },
      mid: { wins: 1, losses: 1 },
      big: { wins: 0, losses: 1 },
    });
  });

  it("counts an overtime game by its final margin", () => {
    // Level after four quarters, A wins by 7 in overtime
    const ot = game("2026-10-01", "A", "B", 92, 85, { regulation: [80, 80] });
    expect(marginRecords([ot]).A.mid).toEqual({ wins: 1, losses: 0 });
    expect(marginRecords([ot]).A.close).toEqual({ wins: 0, losses: 0 });
  });

  it("counts only away games with venue away", () => {
    const records = marginRecords(
      [game("2026-10-01", "A", "B", 80, 78), game("2026-10-02", "B", "A", 70, 90)],
      "away",
    );
    expect(records.A).toEqual({
      close: { wins: 0, losses: 0 },
      mid: { wins: 0, losses: 0 },
      big: { wins: 1, losses: 0 },
    });
  });
});

describe("streakSummary", () => {
  // A: W W W L L W (home, home, away, away, home, away)
  const schedule = [
    game("2026-10-01", "A", "B", 80, 70),
    game("2026-10-02", "A", "B", 80, 70),
    game("2026-10-03", "B", "A", 70, 80),
    game("2026-10-04", "B", "A", 80, 70),
    game("2026-10-05", "A", "B", 70, 80),
    game("2026-10-06", "B", "A", 70, 80),
  ];

  it("gives the current and longest runs and the last 10", () => {
    expect(streakSummary(schedule).A).toEqual({
      current: { result: "W", count: 1 },
      longestWins: 3,
      longestLosses: 2,
      lastTen: { wins: 4, losses: 2 },
    });
  });

  it("counts only home games with venue home", () => {
    // A at home: W W L
    expect(streakSummary(schedule, "home").A).toEqual({
      current: { result: "L", count: 1 },
      longestWins: 2,
      longestLosses: 1,
      lastTen: { wins: 2, losses: 1 },
    });
  });

  it("has no current run before the first game", () => {
    const unplayed = game("2026-10-01", "A", "B", 0, 0, { played: false });
    expect(streakSummary([unplayed]).A).toEqual({
      current: null,
      longestWins: 0,
      longestLosses: 0,
      lastTen: { wins: 0, losses: 0 },
    });
  });

  it("keeps only the last 10 games", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      game(`2026-10-${String(i + 1).padStart(2, "0")}`, "A", "B", i < 2 ? 70 : 80, 75),
    );
    expect(streakSummary(many).A.lastTen).toEqual({ wins: 10, losses: 0 });
    expect(streakSummary(many).A.longestLosses).toBe(2);
  });
});

describe("standingsViewData", () => {
  it("puts every club in every part", () => {
    const data = standingsViewData(
      [
        game("2026-10-01", "A", "B", 80, 70),
        game("2026-10-08", "C", "D", 0, 0, { played: false }),
      ],
      "all",
    );
    expect(data.months).toEqual(["2026-10"]);
    expect(Object.keys(data.calendar).sort()).toEqual(["A", "B", "C", "D"]);
    expect(data.streaks.C.current).toBeNull();
    expect(data.margins.B.mid).toEqual({ wins: 0, losses: 1 });
  });
});
