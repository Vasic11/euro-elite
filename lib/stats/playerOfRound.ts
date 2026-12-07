/**
 * Player of the round: the best single-game PIR among the games of one round.
 * Pure function, no API, DB or React.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type { GamePlayerLine } from "./game";

/** What the function needs from one game (a `GameDetail` fits). */
export type RoundGameLines = {
  gameCode: number;
  home: { team: TeamSummary; score: number };
  away: { team: TeamSummary; score: number };
  players: GamePlayerLine[];
};

export type PlayerOfRound = {
  personCode: string;
  name: string;
  team: TeamSummary;
  opponent: TeamSummary;
  gameCode: number;
  won: boolean;
  line: GamePlayerLine["line"];
};

/**
 * Highest PIR among players who got on the court. Ties: more points, then
 * fewer minutes (the same output in less time), then the person code, so the
 * answer never depends on the order of the input. Null when nobody played.
 */
export function playerOfTheRound(games: RoundGameLines[]): PlayerOfRound | null {
  let best: PlayerOfRound | null = null;
  for (const game of games) {
    for (const p of game.players) {
      if (p.line.seconds <= 0) continue;
      const [mine, theirs] = p.isHome ? [game.home, game.away] : [game.away, game.home];
      const candidate: PlayerOfRound = {
        personCode: p.personCode,
        name: p.name,
        team: mine.team,
        opponent: theirs.team,
        gameCode: game.gameCode,
        won: mine.score > theirs.score,
        line: p.line,
      };
      if (!best || isBetter(candidate, best)) best = candidate;
    }
  }
  return best;
}

function isBetter(a: PlayerOfRound, b: PlayerOfRound): boolean {
  if (a.line.pir !== b.line.pir) return a.line.pir > b.line.pir;
  if (a.line.points !== b.line.points) return a.line.points > b.line.points;
  if (a.line.seconds !== b.line.seconds) return a.line.seconds < b.line.seconds;
  return a.personCode < b.personCode;
}
