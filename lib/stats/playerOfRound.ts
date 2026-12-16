/**
 * Player of the round: the best single-game PIR among the games of one round.
 * Pure function, no API, DB or React.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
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

/** A round and its games, as the home page holds them. */
export type RoundGames = { round: number; games: ScheduledGame[] };

/** Which games the player of the round is picked from. */
export type StarSource = {
  round: number;
  /** Played games only: the game entries read are exactly these. */
  games: ScheduledGame[];
  /** Set while the round is still being played ("7 of 10 games"). */
  progress: { played: number; total: number } | null;
};

/**
 * The round the player of the round comes from. `current` is the round after
 * the last completed one (`getHomeRounds().next`). Once it has a played game,
 * its best player so far, with the progress; until then the last completed
 * round, whole. Null before any game is played.
 */
export function starSource(
  last: RoundGames | null,
  current: RoundGames | null,
): StarSource | null {
  const played = current?.games.filter((g) => g.played) ?? [];
  if (current && played.length > 0) {
    return {
      round: current.round,
      games: played,
      progress:
        played.length < current.games.length
          ? { played: played.length, total: current.games.length }
          : null,
    };
  }
  return last ? { round: last.round, games: last.games, progress: null } : null;
}
