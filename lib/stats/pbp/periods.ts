/** Player splits: one line per player and period, plus a clutch line. */
import type { Stint } from "./lineups";
import { FIRST_OVERTIME, type Play, type Side } from "./parse";
import { timeline } from "./timeline";

/** All overtimes together. */
export const OVERTIME_PERIOD = FIRST_OVERTIME;
/**
 * Clutch is not a period: its numbers are already inside periods 4 and 5.
 * Adding it to them counts them twice, so totals go through `sumPeriods`.
 */
export const CLUTCH_PERIOD = 9;

export type PeriodTotals = {
  seconds: number;
  points: number;
  fg2Made: number;
  fg2Att: number;
  fg3Made: number;
  fg3Att: number;
  ftMade: number;
  ftAtt: number;
  reb: number;
  ast: number;
  tov: number;
  plusMinus: number;
};

export type PlayerPeriod = PeriodTotals & {
  person: string;
  side: Side;
  /** 1–4, `OVERTIME_PERIOD` or `CLUTCH_PERIOD`. */
  period: number;
};

const emptyTotals = (): PeriodTotals => ({
  seconds: 0,
  points: 0,
  fg2Made: 0,
  fg2Att: 0,
  fg3Made: 0,
  fg3Att: 0,
  ftMade: 0,
  ftAtt: 0,
  reb: 0,
  ast: 0,
  tov: 0,
  plusMinus: 0,
});

const PLAY_TOTALS: Readonly<Record<string, Partial<PeriodTotals>>> = {
  "2FGM": { points: 2, fg2Made: 1, fg2Att: 1 },
  "2FGA": { fg2Att: 1 },
  "3FGM": { points: 3, fg3Made: 1, fg3Att: 1 },
  "3FGA": { fg3Att: 1 },
  FTM: { points: 1, ftMade: 1, ftAtt: 1 },
  FTA: { ftAtt: 1 },
  O: { reb: 1 },
  D: { reb: 1 },
  AS: { ast: 1 },
  TO: { tov: 1 },
};

function add(target: PeriodTotals, extra: Partial<PeriodTotals>) {
  for (const key of Object.keys(extra) as (keyof PeriodTotals)[]) {
    target[key] += extra[key] ?? 0;
  }
}

/**
 * Lines of every player who was on the court or recorded something in a
 * period. Team rebounds and team turnovers have no player and are not here, so
 * team totals per quarter must be counted from the plays instead.
 */
export function playerPeriods(plays: Play[], stints: Stint[]): PlayerPeriod[] {
  const lines = new Map<string, PlayerPeriod>();
  const count = (
    person: string,
    side: Side,
    period: number,
    clutch: boolean,
    extra: Partial<PeriodTotals>,
  ) => {
    const periods = [Math.min(period, OVERTIME_PERIOD)];
    if (clutch) periods.push(CLUTCH_PERIOD);
    for (const p of periods) {
      const key = `${person}|${p}`;
      const line = lines.get(key) ?? { person, side, period: p, ...emptyTotals() };
      add(line, extra);
      lines.set(key, line);
    }
  };

  for (const { period, clutch, seconds, home, away, homePoints, awayPoints } of stints) {
    const margin = homePoints - awayPoints;
    for (const person of home) {
      count(person, 0, period, clutch, { seconds, plusMinus: margin });
    }
    for (const person of away) {
      count(person, 1, period, clutch, { seconds, plusMinus: 0 - margin });
    }
  }
  for (const { play, clutch } of timeline(plays)) {
    const extra = PLAY_TOTALS[play.type];
    if (!extra || !play.person || play.side === null) continue;
    count(play.person, play.side, play.period, clutch, extra);
  }

  return [...lines.values()].sort(
    (a, b) => a.side - b.side || a.person.localeCompare(b.person) || a.period - b.period,
  );
}

/** Totals over real periods; clutch lines are skipped, never added. */
export function sumPeriods(lines: (PeriodTotals & { period: number })[]): PeriodTotals {
  const total = emptyTotals();
  for (const line of lines) {
    if (line.period === CLUTCH_PERIOD) continue;
    for (const key of Object.keys(total) as (keyof PeriodTotals)[]) {
      total[key] += line[key];
    }
  }
  return total;
}
