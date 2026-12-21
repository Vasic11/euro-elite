import "server-only";

import { and, eq, gt, lte } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { games } from "@/lib/db/schema";
import { SEASON_CODE } from "@/lib/euroleague/config";
import { LIVE_WINDOW_MS, isLiveAt } from "@/lib/stats/live";

/** How long one database answer is reused by this server instance. */
const MEMO_MS = 60_000;
/** A game starting this soon makes an empty answer short-lived on the CDN. */
export const STARTS_SOON_MS = 10 * 60_000;
/** With no game tipping off within this, an empty answer is cached longest. */
export const STARTS_LATER_MS = 2 * 60 * 60_000;

export type LiveGames = {
  /** Games live by the server's clock (`isLiveAt`, the browser's rule). */
  live: { gameCode: number; date: string }[];
  /** Codes of the unplayed games that tip off within `STARTS_SOON_MS`. */
  soon: number[];
  /** An unplayed game tips off within `STARTS_SOON_MS` (`soon` is not empty). */
  startsSoon: boolean;
  /** An unplayed game tips off within `STARTS_LATER_MS` (2 h). */
  startsWithin2h: boolean;
};

let memo: { at: number; value: LiveGames } | null = null;

/**
 * Which games are live now, from the `games` table: one small query for the
 * unplayed games that tipped off in the last 3 h or start in the next 2 h.
 * Not the season cache entry (~20 Runtime Cache units per read) and not
 * `unstable_cache`: the answer is kept in this instance's memory for 60 s.
 */
export async function getLiveGames(now = Date.now()): Promise<LiveGames> {
  if (memo && now - memo.at < MEMO_MS) return memo.value;
  const rows = await getDb()
    .select({ gameCode: games.gameCode, utcDate: games.utcDate, played: games.played })
    .from(games)
    .where(
      and(
        eq(games.seasonCode, SEASON_CODE),
        eq(games.played, false),
        gt(games.utcDate, new Date(now - LIVE_WINDOW_MS)),
        lte(games.utcDate, new Date(now + STARTS_LATER_MS)),
      ),
    );
  const value = liveGamesAt(
    rows.map((r) => ({
      gameCode: r.gameCode,
      date: r.utcDate.toISOString(),
      played: r.played,
    })),
    now,
  );
  memo = { at: now, value };
  return value;
}

/** Pure part of `getLiveGames`: split the rows into live and starting soon or later. */
export function liveGamesAt(
  rows: { gameCode: number; date: string; played: boolean }[],
  now: number,
): LiveGames {
  const live = rows
    .filter((g) => isLiveAt(g, now))
    .map(({ gameCode, date }) => ({ gameCode, date }))
    .toSorted((a, b) => a.gameCode - b.gameCode);
  const startsWithin = (ms: number) => (g: { date: string; played: boolean }) => {
    const tip = Date.parse(g.date);
    return !g.played && tip > now && tip - now <= ms;
  };
  const soon = rows
    .filter(startsWithin(STARTS_SOON_MS))
    .map((g) => g.gameCode)
    .toSorted((a, b) => a - b);
  return {
    live,
    soon,
    startsSoon: soon.length > 0,
    startsWithin2h: rows.some(startsWithin(STARTS_LATER_MS)),
  };
}
