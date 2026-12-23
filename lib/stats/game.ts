/**
 * Logic of the game page: game state, period labels, one team's box score
 * (order, did-not-play list, team total) and the last completed round.
 * Pure functions, no API, DB or React.
 */
import type { ScheduledGame } from "./aggregate";
import { type DetailedBoxLine, type StatRow, statRow } from "./boxScore";

/**
 * What the game page renders on the server. "live" is reserved for the
 * live-scores PR: a static page cannot know "now", so here a game is final or
 * scheduled; the browser switches a scheduled header to "LIVE" by its clock
 * (`liveStatus` in `./live`).
 */
export type GameState = "scheduled" | "live" | "final";

export function gameState(game: { played: boolean }): GameState {
  return game.played ? "final" : "scheduled";
}

/** "Q1".."Q4", then "OT1", "OT2", ... for every period after the fourth. */
export function periodLabels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`));
}

/** One player's line in one game, with what the box score shows next to it. */
export type GamePlayerLine = {
  personCode: string;
  /** Already formatted for display. */
  name: string;
  dorsal: number | null;
  isHome: boolean;
  line: DetailedBoxLine;
};

export type TeamBox = {
  /** Players who got on the court: starters first, then by minutes, then by number. */
  played: GamePlayerLine[];
  /** In the squad with 0 seconds (and not on the court now), by number. */
  dnp: GamePlayerLine[];
  /** Sum of the players who played; null when nobody did (no box score). */
  total: StatRow | null;
};

const byDorsal = (a: GamePlayerLine, b: GamePlayerLine) =>
  (a.dorsal ?? 999) - (b.dorsal ?? 999) || a.name.localeCompare(b.name);

/**
 * The box score of the home (`isHome`) or away team. `onCourt` (live only):
 * codes of the players on the court now; the API can still give them 0:00 or
 * "DNP", but they are playing.
 */
export function teamBox(
  players: GamePlayerLine[],
  isHome: boolean,
  onCourt: ReadonlySet<string> = new Set(),
): TeamBox {
  const hasPlayed = (p: GamePlayerLine) =>
    p.line.seconds > 0 || onCourt.has(p.personCode);
  const mine = players.filter((p) => p.isHome === isHome);
  const played = mine
    .filter(hasPlayed)
    .toSorted(
      (a, b) =>
        Number(b.line.started) - Number(a.line.started) ||
        b.line.seconds - a.line.seconds ||
        byDorsal(a, b),
    );
  const dnp = mine.filter((p) => !hasPlayed(p)).toSorted(byDorsal);
  return {
    played,
    dnp,
    // DNP lines are left out on purpose.
    total: statRow(
      played.map((p) => p.line),
      "totals",
      true,
    ),
  };
}

/**
 * Games of the highest round in which every game is played (empty before the
 * first round is over), by date.
 */
export function lastCompletedRound(games: ScheduledGame[]): ScheduledGame[] {
  const rounds = new Map<number, ScheduledGame[]>();
  for (const g of games) rounds.set(g.round, [...(rounds.get(g.round) ?? []), g]);
  const complete = [...rounds.entries()]
    .filter(([, list]) => list.every((g) => g.played))
    .map(([round]) => round);
  if (complete.length === 0) return [];
  const round = Math.max(...complete);
  return rounds.get(round)!.toSorted((a, b) => a.date.localeCompare(b.date));
}
