/** Game time and the clutch rule, shared by lineups and player splits. */
import { FIRST_OVERTIME, type Play, periodSeconds } from "./parse";

export const CLUTCH_SECONDS = 300;
export const CLUTCH_MARGIN = 5;

/** Last 5 minutes of the 4th quarter or any overtime, within 5 points. */
export function isClutch(period: number, sec: number, margin: number): boolean {
  return (
    period >= 4 &&
    (period >= FIRST_OVERTIME || sec <= CLUTCH_SECONDS) &&
    Math.abs(margin) <= CLUTCH_MARGIN
  );
}

export type Step = {
  play: Play;
  /** Clock before and after the play; never goes up within a period. */
  from: number;
  to: number;
  /** Home minus away before the play. */
  margin: number;
  /** Whether the play itself is clutch, judged by the score before it. */
  clutch: boolean;
};

/**
 * Plays with the time that passed before each. The recorded clock sometimes
 * goes up by 1–3 s, so time is counted on a clock that only runs down.
 */
export function timeline(plays: Play[]): Step[] {
  let period = 0;
  let clock = 0;
  let margin = 0;
  let previousClutch = false;

  return plays.map((play) => {
    if (play.period !== period) {
      period = play.period;
      clock = periodSeconds(period);
    }
    const from = clock;
    clock = Math.min(clock, play.sec);

    // An assist is listed right after its basket and belongs to the same moment,
    // even when that basket took the margin past 5.
    const clutch = play.type === "AS" ? previousClutch : isClutch(period, clock, margin);
    const step = { play, from, to: clock, margin, clutch };

    previousClutch = clutch;
    margin = play.home - play.away;
    return step;
  });
}
