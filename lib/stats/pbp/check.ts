/** Compares a parsed game with its official box score before anything is stored. */
import type { PlayerGameStatsRow } from "../../db/schema";

import { lineupStats, type Starters, type Stint } from "./lineups";
import { KNOWN_PLAY_TYPES, type ParsedGame } from "./parse";
import type { Shot } from "./shots";

/** The `player_game_stats` columns the checks need. */
export type BoxRow = Pick<
  PlayerGameStatsRow,
  | "personCode"
  | "isHome"
  | "started"
  | "plusMinus"
  | "fg2Made"
  | "fg2Att"
  | "fg3Made"
  | "fg3Att"
>;

export function startersOf(box: BoxRow[]): Starters {
  const codes = (isHome: boolean) =>
    box
      .filter((row) => row.started && row.isHome === isHome)
      .map((row) => row.personCode);
  return { home: codes(true), away: codes(false) };
}

export type GameCheck = {
  /** The end of the game ("EG") is recorded. */
  complete: boolean;
  /** The final score is the official one. */
  scoreOk: boolean;
  /** Every basket has the API's running score; false = baskets listed out of order. */
  flowOk: boolean;
  /** Five on each side all game and every player's +/- equals the official one. */
  lineupsOk: boolean;
  /** Every shot has its play and each player's made/attempted match. */
  shotsOk: boolean;
  /** What differs, for the log. */
  issues: string[];
};

/**
 * Seconds are deliberately not compared: the official box score can be a full
 * minute off for players substituted right before an overtime (game 112).
 */
export function checkGame(input: {
  game: ParsedGame;
  stints: Stint[];
  shots: { shots: Shot[]; unmatched: number };
  box: BoxRow[];
  finalScore: { home: number; away: number };
}): GameCheck {
  const { game, stints, shots, box, finalScore } = input;
  const issues: string[] = [];

  const complete = game.plays.some((play) => play.type === "EG");
  if (!complete) issues.push("no EG play");

  const last = game.plays.at(-1);
  const scoreIssues: string[] = [];
  if (last?.home !== finalScore.home || last?.away !== finalScore.away) {
    scoreIssues.push(
      `score ${last?.home}:${last?.away}, expected ${finalScore.home}:${finalScore.away}`,
    );
  }
  if (game.scoreMismatches > 0) {
    issues.push(`${game.scoreMismatches} baskets with another running score`);
  }

  const lineupIssues: string[] = [];
  const uneven = stints.filter((s) => s.home.length !== 5 || s.away.length !== 5).length;
  if (stints.length === 0) lineupIssues.push("no lineups");
  if (uneven > 0) lineupIssues.push(`${uneven} stints without five on each side`);
  const plusMinus = new Map(
    ([0, 1] as const).flatMap((side) =>
      lineupStats(stints, side, 1).map((stat) => [stat.people[0], stat.plusMinus]),
    ),
  );
  for (const row of box) {
    const ours = plusMinus.get(row.personCode) ?? 0;
    if (ours !== row.plusMinus) {
      lineupIssues.push(`+/- of ${row.personCode}: ${ours}, box ${row.plusMinus}`);
    }
  }

  const shotIssues: string[] = [];
  if (shots.unmatched > 0) shotIssues.push(`${shots.unmatched} shots without a play`);
  for (const row of box) {
    const own = shots.shots.filter((shot) => shot.person === row.personCode);
    const line = (points: 2 | 3) => {
      const tries = own.filter((shot) => shot.points === points);
      return `${tries.filter((shot) => shot.made).length}/${tries.length}`;
    };
    const ours = `${line(2)} ${line(3)}`;
    const official = `${row.fg2Made}/${row.fg2Att} ${row.fg3Made}/${row.fg3Att}`;
    if (ours !== official) {
      shotIssues.push(`shots of ${row.personCode}: ${ours}, box ${official}`);
    }
  }

  // Reported, not fatal: a new type should not stop the sync.
  const unknown = new Set(
    game.plays.map((play) => play.type).filter((type) => !KNOWN_PLAY_TYPES.has(type)),
  );
  if (unknown.size > 0) issues.push(`unknown play types: ${[...unknown].join(", ")}`);

  return {
    complete,
    scoreOk: scoreIssues.length === 0,
    flowOk: game.scoreMismatches === 0,
    lineupsOk: lineupIssues.length === 0,
    shotsOk: shotIssues.length === 0,
    issues: [...issues, ...scoreIssues, ...lineupIssues, ...shotIssues],
  };
}
