/**
 * When a game counts as "live" without live data: the browser's clock says it
 * has started, the last sync has not marked it played, and tip-off was less
 * than `LIVE_WINDOW_MS` ago. Used by the featured card and every game row.
 * Pure functions, no API, DB or React.
 */

const HOUR = 3_600_000;

/**
 * How long after tip-off an unplayed game still counts as live. A game lasts
 * about 2 h; the sync marks it played within ~75 min of the end. Past this, a
 * game that is still not played is late data or postponed, never "live".
 */
export const LIVE_WINDOW_MS = 3 * HOUR;

/** Started (by `now`), not played, and within the live window. */
export function isLiveAt(game: { played: boolean; date: string }, now: number): boolean {
  const tip = Date.parse(game.date);
  return !game.played && now >= tip && now < tip + LIVE_WINDOW_MS;
}

/**
 * What a game page shows for a game at `now`: null when it is not live (not
 * started, played, or past the live window), otherwise live with the score
 * the last sync stored, if any. The same rule as the home page and game rows.
 */
export function liveStatus(
  game: { played: boolean; date: string; homeScore: number; awayScore: number },
  now: number,
): { score: [number, number] | null } | null {
  return isLiveAt(game, now) ? { score: syncedScore(game) } : null;
}

/** The score the last sync stored for a game not yet played, or null (0–0). */
export function syncedScore(game: {
  homeScore: number;
  awayScore: number;
}): [number, number] | null {
  return game.homeScore + game.awayScore > 0 ? [game.homeScore, game.awayScore] : null;
}
