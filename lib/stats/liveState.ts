/**
 * The state of a game from the live API: which period, the clock, the score,
 * and the live box score as our own box lines. Pure functions, no API, DB or
 * React; tested on the recordings in fixtures/live/144 and fixtures/live/176.
 *
 * Header alone tells breaks, half-time and the end apart through `GameTime`
 * (whole minutes played): it is exactly 10:00 / 20:00 / 30:00 / 40:00 in a
 * break. Overtime (5 min periods, so 45:00, 50:00…) was never recorded: those
 * rules are assumptions, covered only by a hand-made test.
 */
import type {
  LiveBoxscoreDto,
  LiveHeaderDto,
  LivePlayerStatsDto,
} from "@/lib/euroleague/schemas";

import type { DetailedBoxLine } from "./boxScore";

export type LivePhase =
  /** No live data yet (empty body), or live data before tip-off. */
  | "pregame"
  /** A period is on (the clock may be stopped). */
  | "live"
  /** Break after Q1, after Q3, or before an overtime (score tied). */
  | "break"
  | "halftime"
  /** Final buzzer by the clock, not yet confirmed (`Live` still true). */
  | "ended"
  /** `Live` false after the game: the API's result is final. */
  | "final"
  /** A combination never seen in the recordings: show the score only. */
  | "unknown";

export type LiveState = {
  phase: LivePhase;
  /**
   * The period being played, or the one just finished in a break / at the end:
   * 1–4 quarters, 5 = first overtime. null before tip-off and when unknown.
   */
  period: number | null;
  /** "mm:ss" left in the period; null when there is no meaningful clock. */
  clock: string | null;
  /** [home, away]; null before any live data. */
  score: [number, number] | null;
  /** Points per regulation quarter up to `period`, [home, away] each. */
  quarters: [number, number][];
};

const REGULATION_MINUTES = 40;
const OVERTIME_MINUTES = 5;
const CLOCK = /^\d\d:\d\d$/;

/** Minutes played when period `n` starts (1 → 0, 4 → 30, 5 = OT1 → 40, 6 → 45). */
function periodStartMinute(n: number): number {
  return n <= 4 ? (n - 1) * 10 : REGULATION_MINUTES + (n - 5) * OVERTIME_MINUTES;
}

/** "39:00" → 39; null for anything else. */
function minutesOf(gameTime: string): number | null {
  const match = /^(\d+):(\d\d)$/.exec(gameTime.trim());
  return match ? Number(match[1]) : null;
}

/** The period just finished when `GameTime` says `minutes` in a break, or null. */
function periodEndingAt(minutes: number): number | null {
  if (minutes > 0 && minutes <= REGULATION_MINUTES) {
    return minutes % 10 === 0 ? minutes / 10 : null;
  }
  const extra = minutes - REGULATION_MINUTES;
  return extra > 0 && extra % OVERTIME_MINUTES === 0
    ? 4 + extra / OVERTIME_MINUTES
    : null;
}

/**
 * Per-quarter points, quarters 1..`upTo`, from Header's cumulative
 * `ScoreQuarterN`. Those are updated apart from `ScoreA/B` and can differ from
 * them by a basket (13 of 163 responses during play in 176), so the last
 * quarter of regulation is the score minus the quarter before: the quarters
 * always add up to the score shown. In overtime the score includes overtime
 * points, so all four come from the cumulative fields.
 */
function quarterPoints(h: LiveHeaderDto, upTo: number): [number, number][] {
  const home = [h.ScoreQuarter1A, h.ScoreQuarter2A, h.ScoreQuarter3A, h.ScoreQuarter4A];
  const away = [h.ScoreQuarter1B, h.ScoreQuarter2B, h.ScoreQuarter3B, h.ScoreQuarter4B];
  if (upTo <= 4 && upTo >= 1) {
    home[upTo - 1] = h.ScoreA;
    away[upTo - 1] = h.ScoreB;
  }
  const out: [number, number][] = [];
  for (let i = 0; i < Math.min(upTo, 4); i++) {
    out.push([home[i] - (i ? home[i - 1] : 0), away[i] - (i ? away[i - 1] : 0)]);
  }
  return out;
}

/**
 * The game's state from Header (null = the empty body before live data).
 * Rules, in order:
 * 1. empty body → pregame;
 * 2. a quarter number → live; no clock at the start of a period ("", null, or
 *    "00:00" while `GameTime` is still the period's first minute);
 * 3. `Live` false after at least 40 minutes → final;
 * 4. no quarter, no clock, nothing played → pregame;
 * 5. no quarter, "00:00": `GameTime` 10 / 30 → break, 20 → half-time,
 *    40, 45, 50… → break before overtime when tied, otherwise ended.
 */
export function liveState(header: LiveHeaderDto | null): LiveState {
  if (!header)
    return { phase: "pregame", period: null, clock: null, score: null, quarters: [] };

  const score: [number, number] = [header.ScoreA, header.ScoreB];
  const minutes = minutesOf(header.GameTime);
  const quarter = header.Quarter.trim();
  const clock = header.RemainingPartialTime?.trim() ?? "";

  if (quarter) {
    const period = Number(quarter);
    if (!Number.isInteger(period) || period < 1) {
      return { phase: "unknown", period: null, clock: null, score, quarters: [] };
    }
    const atStart = clock === "00:00" && minutes === periodStartMinute(period);
    return {
      phase: "live",
      period,
      clock: CLOCK.test(clock) && !atStart ? clock : null,
      score,
      quarters: quarterPoints(header, period),
    };
  }

  const ended = minutes === null ? null : periodEndingAt(minutes);
  if (!header.Live && minutes !== null && minutes >= REGULATION_MINUTES) {
    return {
      phase: "final",
      period: ended,
      clock: null,
      score,
      // After overtime (`ended` > 4) the score includes overtime points, so Q4
      // must come from the cumulative field, not from the score.
      quarters: quarterPoints(header, ended ?? 4),
    };
  }
  if (minutes === 0 && !clock) {
    return { phase: "pregame", period: null, clock: null, score, quarters: [] };
  }
  if (header.Live && clock === "00:00" && ended !== null) {
    const phase: LivePhase =
      ended === 2 ? "halftime" : ended < 4 || score[0] === score[1] ? "break" : "ended";
    return {
      phase,
      period: ended,
      clock: null,
      score,
      quarters: quarterPoints(header, ended),
    };
  }
  return { phase: "unknown", period: null, clock: null, score, quarters: [] };
}

/**
 * Header's state with the score raised to the box score's team totals where
 * those are higher. Header and Boxscore are cached apart, so either can be a
 * basket ahead (box ahead in 176/03, Header ahead in 176/09); a score never
 * goes down, so the higher one per team is the newer one. Points the box adds
 * go to the last quarter shown, so the quarters still add up to the score
 * (after Q4 the overtime column is the score minus the quarters anyway).
 * Period and clock always come from Header.
 */
export function mergeLiveScore(state: LiveState, box: LiveBoxscoreDto | null): LiveState {
  if (!state.score || !box || box.Stats.length < 2) return state;
  const totals = [box.Stats[0].totr.Points, box.Stats[1].totr.Points];
  const extra = [
    Math.max(0, totals[0] - state.score[0]),
    Math.max(0, totals[1] - state.score[1]),
  ];
  if (extra[0] === 0 && extra[1] === 0) return state;
  const score: [number, number] = [state.score[0] + extra[0], state.score[1] + extra[1]];
  const last = state.quarters.length - 1;
  const inRegulation = (state.period ?? 0) <= 4;
  const quarters = state.quarters.map(([home, away], i): [number, number] =>
    i === last && inRegulation ? [home + extra[0], away + extra[1]] : [home, away],
  );
  return { ...state, score, quarters };
}

/** One player's line from the live box score. */
export type LiveBoxPlayer = {
  /** Our person code: "P013431   " → "013431". */
  personCode: string;
  /** As the API writes it, "SURNAME, NAME". */
  name: string;
  dorsal: number | null;
  isHome: boolean;
  /** On the court right now. */
  onCourt: boolean;
  line: DetailedBoxLine;
};

/** "17:28" → 1048; "DNP", null or anything else → 0. */
export function minutesToSeconds(minutes: string | null): number {
  const match = /^(\d+):(\d\d)$/.exec(minutes?.trim() ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

function boxLine(p: LivePlayerStatsDto, personCode: string): DetailedBoxLine {
  return {
    playerCode: personCode,
    teamCode: p.Team.trim(),
    started: p.IsStarter === 1,
    seconds: minutesToSeconds(p.Minutes),
    points: p.Points,
    twoMade: p.FieldGoalsMade2,
    twoAttempted: p.FieldGoalsAttempted2,
    threeMade: p.FieldGoalsMade3,
    threeAttempted: p.FieldGoalsAttempted3,
    ftMade: p.FreeThrowsMade,
    ftAttempted: p.FreeThrowsAttempted,
    offRebounds: p.OffensiveRebounds,
    defRebounds: p.DefensiveRebounds,
    rebounds: p.TotalRebounds,
    assists: p.Assistances,
    steals: p.Steals,
    turnovers: p.Turnovers,
    blocks: p.BlocksFavour,
    blocksAgainst: p.BlocksAgainst,
    foulsCommitted: p.FoulsCommited,
    foulsDrawn: p.FoulsReceived,
    plusMinus: p.Plusminus,
    pir: p.Valuation,
  };
}

/**
 * Every player of the live box score (home team first, DNP included). Unlike
 * the v3 box score the sync stores, technical and flagrant fouls are missing
 * from `foulsCommitted` and so `pir` is one higher for each: once the game is
 * played, the database wins.
 */
export function liveBoxPlayers(box: LiveBoxscoreDto): LiveBoxPlayer[] {
  return box.Stats.flatMap((team, index) =>
    team.PlayersStats.map((p) => {
      const personCode = p.Player_ID.trim().replace(/^P/, "");
      const dorsal = Number.parseInt(p.Dorsal, 10);
      return {
        personCode,
        name: p.Player.trim(),
        dorsal: Number.isNaN(dorsal) ? null : dorsal,
        isHome: index === 0,
        onCourt: p.IsPlaying === 1,
        line: boxLine(p, personCode),
      };
    }),
  );
}
