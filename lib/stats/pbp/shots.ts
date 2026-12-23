/** Field goal attempts with coordinates, from the Points endpoint. */
import type { PointsDto } from "../../euroleague/schemas";

import { parsePersonCode, type Play, type Side } from "./parse";

export type Shot = {
  /** NUMBEROFPLAY of the same shot in the play-by-play. */
  num: number;
  person: string;
  side: Side;
  period: number;
  sec: number;
  /** Centimeters from the rim; Y grows towards midcourt. Both teams share one half. */
  x: number;
  y: number;
  points: 2 | 3;
  made: boolean;
  fastbreak: boolean;
  secondChance: boolean;
  offTurnover: boolean;
};

const FIELD_GOALS: Readonly<Record<string, { points: 2 | 3; made: boolean }>> = {
  "2FGM": { points: 2, made: true },
  "2FGA": { points: 2, made: false },
  "3FGM": { points: 3, made: true },
  "3FGA": { points: 3, made: false },
};

/**
 * Shots with their period, clock and team taken from the matching play. Free
 * throws are left out (they have no position). A row with no matching play is
 * counted in `unmatched`: the two endpoints are cached apart, so during a game
 * one can be ahead of the other.
 */
export function parseShots(
  dto: PointsDto,
  plays: Play[],
): { shots: Shot[]; unmatched: number } {
  const byNum = new Map(plays.map((play) => [play.num, play]));
  const shots: Shot[] = [];
  let unmatched = 0;

  for (const row of dto.Rows) {
    const type = row.ID_ACTION.trim();
    const goal = FIELD_GOALS[type];
    if (!goal) continue;
    const person = parsePersonCode(row.ID_PLAYER);
    const play = byNum.get(row.NUM_ANOT);
    if (
      !person ||
      !play ||
      play.type !== type ||
      play.person !== person ||
      play.side === null
    ) {
      unmatched += 1;
      continue;
    }
    shots.push({
      num: row.NUM_ANOT,
      person,
      side: play.side,
      period: play.period,
      sec: play.sec,
      x: row.COORD_X,
      y: row.COORD_Y,
      ...goal,
      fastbreak: row.FASTBREAK,
      secondChance: row.SECOND_CHANCE,
      offTurnover: row.POINTS_OFF_TURNOVER,
    });
  }
  return { shots, unmatched };
}

/** FIBA lane: 4.9 m wide, 5.8 m from the baseline, which is 1.575 m behind the rim. */
const LANE_HALF_WIDTH = 245;
const LANE_TOP = 580 - 157.5;

export type ShotArea = "paint" | "mid" | "three";

/** Area by position; the API's ZONE letters do not follow the lane. */
export function shotArea(shot: Pick<Shot, "x" | "y" | "points">): ShotArea {
  if (shot.points === 3) return "three";
  return Math.abs(shot.x) <= LANE_HALF_WIDTH && shot.y <= LANE_TOP ? "paint" : "mid";
}
