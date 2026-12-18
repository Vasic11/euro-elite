/**
 * Whether the 15-minute evening sync (`/api/cron/sync-evening`) has anything
 * to do. Decided from the API schedule alone, so an evening without games
 * costs one API request and no database query. Pure, tested in evening.test.ts.
 */

const HOUR_MS = 60 * 60 * 1000;

/**
 * A game that started this long ago may still be in progress, waiting for the
 * API to mark it played (~10 min after the buzzer), or have its box score corrected.
 */
export const EVENING_RECENT_MS = 6 * HOUR_MS;

/** A started game the API still has not marked played is followed this long. */
export const EVENING_UNPLAYED_MS = 48 * HOUR_MS;

/**
 * True if a game started in the last 6 h, or started in the last 48 h and is
 * still not `played`. Before the first tip-off it is false: nothing to store yet.
 */
export function isGameEvening(
  games: { utcDate: Date; played: boolean }[],
  now: Date,
): boolean {
  const t = now.getTime();
  return games.some((g) => {
    const started = g.utcDate.getTime();
    if (started > t) return false;
    const ago = t - started;
    return ago <= EVENING_RECENT_MS || (!g.played && ago <= EVENING_UNPLAYED_MS);
  });
}
