/**
 * "Next up" and "Previous" on the game page: each club's next unplayed game
 * (under a played game) or its last played one (under a scheduled game).
 * Only the season schedule, no extra reads. Pure functions, no API, DB or
 * React.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { type Result, teamGames } from "./standings";

/** One game of a club, from its point of view. */
export type NeighborGame = {
  team: TeamSummary;
  opponent: TeamSummary;
  isHome: boolean;
  gameCode: number;
  date: string;
  round: number;
  phase: string;
  /** Only for a played game. */
  score: { team: number; opponent: number; result: Result } | null;
};

/** The game whose neighbors are shown: only what the lookup needs. */
type GameRef = { gameCode: number; home: { code: string }; away: { code: string } };

function fromSide(teamCode: string, g: ScheduledGame): NeighborGame {
  const isHome = g.home.code === teamCode;
  const team = isHome ? g.homeScore : g.awayScore;
  const opponent = isHome ? g.awayScore : g.homeScore;
  return {
    team: isHome ? g.home : g.away,
    opponent: isHome ? g.away : g.home,
    isHome,
    gameCode: g.gameCode,
    date: g.date,
    round: g.round,
    phase: g.phase,
    score: g.played ? { team, opponent, result: team > opponent ? "W" : "L" } : null,
  };
}

function neighbors(
  game: GameRef,
  schedule: ScheduledGame[],
  pick: (games: ReturnType<typeof teamGames>) => ScheduledGame[],
): NeighborGame[] {
  return [game.home.code, game.away.code].flatMap((code) => {
    const found = pick(teamGames(code, schedule)).find(
      (g) => g.gameCode !== game.gameCode,
    );
    return found ? [fromSide(code, found)] : [];
  });
}

/**
 * Each club's earliest unplayed game (home club first). A club with none
 * left (end of the season) is left out.
 */
export function nextGames(game: GameRef, schedule: ScheduledGame[]): NeighborGame[] {
  return neighbors(game, schedule, (g) => g.upcoming);
}

/** Each club's latest played game (home club first); a club with none is left out. */
export function previousGames(game: GameRef, schedule: ScheduledGame[]): NeighborGame[] {
  return neighbors(game, schedule, (g) => g.results);
}
