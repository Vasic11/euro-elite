/** Who was on the court when: starters plus IN/OUT plays. */
import type { Play, Side } from "./parse";
import { CLUTCH_SECONDS, isClutch, timeline } from "./timeline";

export type Starters = { home: string[]; away: string[] };

/** A stretch of one period with the same ten players and the same clutch state. */
export type Stint = {
  period: number;
  clutch: boolean;
  seconds: number;
  /** Person codes, sorted; five each when the substitutions are complete. */
  home: string[];
  away: string[];
  homePoints: number;
  awayPoints: number;
};

/**
 * Cuts the game into stints. One without time and points is dropped: that is
 * the moment between "IN" and "OUT", when six players are listed. One with
 * points and no time stays (a substitution between two free throws).
 */
export function courtStints(plays: Play[], starters: Starters): Stint[] {
  const court = [new Set(starters.home), new Set(starters.away)] as const;
  const stints: Stint[] = [];
  let current: Stint | null = null;

  const close = () => {
    if (current && (current.seconds > 0 || current.homePoints + current.awayPoints > 0)) {
      stints.push(current);
    }
    current = null;
  };
  const stint = (period: number, clutch: boolean): Stint => {
    if (current && current.period === period && current.clutch === clutch) return current;
    close();
    return (current = {
      period,
      clutch,
      seconds: 0,
      home: [...court[0]].sort(),
      away: [...court[1]].sort(),
      homePoints: 0,
      awayPoints: 0,
    });
  };

  let home = 0;
  let away = 0;
  for (const { play, from, to, margin, clutch } of timeline(plays)) {
    const { period } = play;
    // Time can cross the 5:00 mark between two plays: split it there.
    const cut = Math.min(from, Math.max(to, CLUTCH_SECONDS));
    if (from > cut) {
      stint(period, isClutch(period, from, margin)).seconds += from - cut;
    }
    if (cut > to) stint(period, isClutch(period, cut, margin)).seconds += cut - to;

    if (play.home !== home || play.away !== away) {
      const target = stint(period, clutch);
      target.homePoints += play.home - home;
      target.awayPoints += play.away - away;
      home = play.home;
      away = play.away;
    }

    if (
      (play.type === "IN" || play.type === "OUT") &&
      play.side !== null &&
      play.person
    ) {
      close();
      if (play.type === "IN") court[play.side].add(play.person);
      else court[play.side].delete(play.person);
    }
  }
  close();
  return stints;
}

function sideOf(stint: Stint, side: Side): { people: string[]; plusMinus: number } {
  const margin = stint.homePoints - stint.awayPoints;
  return side === 0
    ? { people: stint.home, plusMinus: margin }
    : { people: stint.away, plusMinus: 0 - margin };
}

export type LineupStat = { people: string[]; seconds: number; plusMinus: number };

/**
 * Time together and +/- of every group of `size` teammates: 1 = players,
 * 2 = pairs, 5 = full lineups. Most used first.
 */
export function lineupStats(stints: Stint[], side: Side, size: 1 | 2 | 5): LineupStat[] {
  const stats = new Map<string, LineupStat>();
  for (const stint of stints) {
    const { people, plusMinus } = sideOf(stint, side);
    for (const group of combinations(people, size)) {
      const key = group.join("|");
      const stat = stats.get(key) ?? { people: group, seconds: 0, plusMinus: 0 };
      stat.seconds += stint.seconds;
      stat.plusMinus += plusMinus;
      stats.set(key, stat);
    }
  }
  return [...stats.values()].sort((a, b) => b.seconds - a.seconds);
}

function combinations(items: string[], size: number): string[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, i) =>
    combinations(items.slice(i + 1), size - 1).map((rest) => [item, ...rest]),
  );
}
