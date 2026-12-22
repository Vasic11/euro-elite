/**
 * Which game and player pages a production build renders ahead, and which
 * upcoming games the warm-up after a sync requests. Pure: no fetch, no env,
 * tested in prerender.test.ts.
 *
 * Why not every page: each prerendered game page is ~1.8 MB of build output
 * (HTML, RSC payload, segments) and every player page ~0.5 MB, so building all
 * of them filled the Vercel deployment storage. The rest render on their first
 * visit (`dynamicParams` stays on) and are cached like any ISR page.
 */

const HOUR = 60 * 60 * 1000;

/** The fields of a scheduled game these rules look at. */
export type PrerenderGame = {
  gameCode: number;
  round: number;
  played: boolean;
  /** Tip-off, ISO time. */
  date: string;
};

/** How many of the latest rounds with a played game are built. */
export const RECENT_ROUNDS = 2;

/** Unplayed games starting within this window are built too (a double-round week). */
export const UPCOMING_WINDOW_MS = 72 * HOUR;

/**
 * A game that started less than this long ago and is not played yet still
 * counts as upcoming (it may be on right now).
 */
export const STARTED_GRACE_MS = 3 * HOUR;

/** How many players are built, by total minutes this season. */
export const PRERENDER_PLAYERS = 100;

/** Upcoming games the warm-up requests: tip-off within this window... */
export const WARM_UPCOMING_WINDOW_MS = 24 * HOUR;

/** ...and at most this many. */
export const WARM_UPCOMING_MAX = 10;

/**
 * Game codes to build ahead:
 * 1. every game of the last `RECENT_ROUNDS` rounds that have a played game
 *    (a round in progress counts, with all its games);
 * 2. every game of the next round: the round of the earliest unplayed game
 *    that tips off at `now - STARTED_GRACE_MS` or later (a game postponed in
 *    an old round never pins that round);
 * 3. every unplayed game tipping off within `UPCOMING_WINDOW_MS`.
 * Sorted by code, no duplicates.
 */
export function prerenderGameCodes(schedule: PrerenderGame[], now: number): string[] {
  const playedRounds = [...new Set(schedule.filter((g) => g.played).map((g) => g.round))]
    .sort((a, b) => b - a)
    .slice(0, RECENT_ROUNDS);

  const upcoming = schedule
    .filter((g) => !g.played && Date.parse(g.date) >= now - STARTED_GRACE_MS)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  const rounds = new Set(playedRounds);
  if (upcoming.length > 0) rounds.add(upcoming[0].round);

  const codes = new Set<number>();
  for (const g of schedule) if (rounds.has(g.round)) codes.add(g.gameCode);
  for (const g of upcoming) {
    if (Date.parse(g.date) < now + UPCOMING_WINDOW_MS) codes.add(g.gameCode);
  }
  return [...codes].sort((a, b) => a - b).map(String);
}

/** The fields of a player these rules look at. */
export type PrerenderPlayer = {
  code: string;
  averages: { games: number; minutes: number } | null;
};

/**
 * Codes of the `limit` players with the most minutes this season (games ×
 * minutes per game), ties by code. Players who have not played are left out.
 */
export function prerenderPlayerCodes(
  players: PrerenderPlayer[],
  limit: number = PRERENDER_PLAYERS,
): string[] {
  return players
    .filter((p) => p.averages != null && p.averages.games > 0)
    .map((p) => ({ code: p.code, minutes: p.averages!.games * p.averages!.minutes }))
    .sort((a, b) => b.minutes - a.minutes || a.code.localeCompare(b.code))
    .slice(0, Math.max(0, limit))
    .map((p) => p.code);
}

/**
 * Upcoming games for the warm-up after a sync: unplayed, tip-off in
 * [now, now + `WARM_UPCOMING_WINDOW_MS`), earliest first, at most
 * `WARM_UPCOMING_MAX`.
 */
export function warmUpcomingCodes(schedule: PrerenderGame[], now: number): number[] {
  return schedule
    .filter((g) => {
      const tipOff = Date.parse(g.date);
      return !g.played && tipOff >= now && tipOff < now + WARM_UPCOMING_WINDOW_MS;
    })
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.gameCode - b.gameCode)
    .slice(0, WARM_UPCOMING_MAX)
    .map((g) => g.gameCode);
}
