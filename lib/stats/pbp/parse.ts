/**
 * EuroLeague play-by-play JSON → a clean list of plays. Pure: no fetch, no DB.
 *
 * Files in this folder import each other (and nothing else at runtime) by
 * relative path, so a plain Node script can reuse them without the `@/` alias.
 */
import type { PlayByPlayDto } from "../../euroleague/schemas";

/** 0 = home, 1 = away. */
export type Side = 0 | 1;

export type Play = {
  /** 1–4, then 5, 6… for overtimes. */
  period: number;
  /** Seconds left in the period, as recorded: it can go UP by a second or three. */
  sec: number;
  /** PLAYTYPE as in the API ("2FGM", "AS", "IN"…), see `KNOWN_PLAY_TYPES`. */
  type: string;
  side: Side | null;
  /** Our person code ("013363"); null for team plays. */
  person: string | null;
  /** Score after this play. */
  home: number;
  away: number;
  /** NUMBEROFPLAY: joins with the shots, never used for ordering. */
  num: number;
};

export type ParsedGame = {
  homeClub: string;
  awayClub: string;
  plays: Play[];
  /** Baskets whose POINTS_A/B differ from the score we count ourselves. */
  scoreMismatches: number;
};

export const BASKET_POINTS: Readonly<Record<string, number>> = {
  "2FGM": 2,
  "3FGM": 3,
  FTM: 1,
};

export const KNOWN_PLAY_TYPES: ReadonlySet<string> = new Set([
  // Shots: M made, A missed.
  ...["2FGM", "2FGA", "3FGM", "3FGA", "FTM", "FTA"],
  // Assist, offensive/defensive rebound, turnover, steal, block, shot blocked.
  ...["AS", "O", "D", "TO", "ST", "FV", "AG"],
  // Fouls: committed, drawn, offensive, flagrant, disruptive, first and second
  // technical, throw-in, coach, bench.
  ...["CM", "RV", "OF", "CMU_FL", "CMU_DI", "CMT1", "CMT2", "CMTI", "C", "B"],
  // Substitutions, timeouts, coach challenge, jump ball, begin/end of period, end of game.
  ...["IN", "OUT", "TOUT", "TOUT_TV", "CCH", "JB", "BP", "EP", "EG"],
]);

export const FIRST_OVERTIME = 5;

export function periodSeconds(period: number): number {
  return period < FIRST_OVERTIME ? 600 : 300;
}

/**
 * "P013363   " → "013363"; null when blank, and for "CO_A"/"CO_B": coach and
 * bench fouls carry the team's bench there, not a person.
 */
export function parsePersonCode(raw: string): string | null {
  const code = raw.trim();
  return code.startsWith("CO_") ? null : code.replace(/^P/, "") || null;
}

function parseClock(raw: string | null): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw?.trim() ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * Plays in the order of the API's lists. `NUMBEROFPLAY` must not be used for
 * sorting: a play corrected later gets a number out of order.
 *
 * The score is counted from the baskets; the API's own POINTS_A/B is only
 * compared with it (null there means 0, not "unknown").
 */
export function parsePlays(dto: PlayByPlayDto): ParsedGame {
  const homeClub = dto.CodeTeamA.trim();
  const awayClub = dto.CodeTeamB.trim();
  const lists = [
    dto.FirstQuarter,
    dto.SecondQuarter,
    dto.ThirdQuarter,
    dto.ForthQuarter,
    dto.ExtraTime,
  ];

  const plays: Play[] = [];
  let home = 0;
  let away = 0;
  let scoreMismatches = 0;

  lists.forEach((list, index) => {
    let period = index + 1;
    let sec = periodSeconds(period);
    let ended = false;

    for (const raw of list ?? []) {
      const type = raw.PLAYTYPE.trim();
      // All overtimes share one list. A new one starts after "EP", not at "BP":
      // substitutions made in the break come before "BP".
      if (ended && period >= FIRST_OVERTIME && type !== "EG") {
        period += 1;
        sec = periodSeconds(period);
        ended = false;
      }
      if (type === "EP") ended = true;

      if (type === "BP") sec = periodSeconds(period);
      else if (type === "EP" || type === "EG") sec = 0;
      else sec = parseClock(raw.MARKERTIME) ?? sec;

      const club = raw.CODETEAM.trim();
      const side: Side | null = club === homeClub ? 0 : club === awayClub ? 1 : null;

      const points = BASKET_POINTS[type] ?? 0;
      if (points > 0) {
        if (side === 0) home += points;
        if (side === 1) away += points;
        if ((raw.POINTS_A ?? 0) !== home || (raw.POINTS_B ?? 0) !== away) {
          scoreMismatches += 1;
        }
      }

      const person = parsePersonCode(raw.PLAYER_ID);
      plays.push({ period, sec, type, side, person, home, away, num: raw.NUMBEROFPLAY });
    }
  });

  return { homeClub, awayClub, plays, scoreMismatches };
}
