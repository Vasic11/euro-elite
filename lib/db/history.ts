import "server-only";

import { and, eq, inArray, lt } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { SEASON_CODE } from "@/lib/euroleague/config";
import { type FinalFourStage, type HistoryByPair, summarizePairs } from "@/lib/stats/h2h";

import { getDb } from "./client";
import { games, historyGames } from "./schema";

/**
 * Cache tag of the head-to-head history. Deliberately NOT `DB_CACHE_TAG`: past
 * seasons never change, so the sync's `revalidateTag("db")` must not throw
 * this entry away and pay for rebuilding it after every game night.
 */
export const HISTORY_CACHE_TAG = "history";

async function loadHistory(): Promise<HistoryByPair> {
  const db = getDb();
  // This season's clubs: every one plays at home in the regular season.
  const current = db
    .selectDistinct({ code: games.homeClubCode })
    .from(games)
    .where(eq(games.seasonCode, SEASON_CODE));

  const [clubs, rows] = await Promise.all([
    current,
    db
      .select()
      .from(historyGames)
      .where(
        and(
          // Only past seasons, even if a backfill ever ran for the current one.
          lt(historyGames.seasonCode, SEASON_CODE),
          inArray(historyGames.homeClubCode, current),
          inArray(historyGames.awayClubCode, current),
        ),
      ),
  ]);

  return summarizePairs(
    rows.map((r) => ({
      season: r.seasonCode,
      gameCode: r.gameCode,
      phase: r.phase,
      stage: r.stage as FinalFourStage | null,
      date: r.utcDate.toISOString(),
      home: r.homeClubCode,
      away: r.awayClubCode,
      homeScore: r.homeScore,
      awayScore: r.awayScore,
    })),
    clubs.map((c) => c.code),
  );
}

/**
 * Head-to-head records of every pair of this season's clubs from past seasons,
 * as ONE cache entry with its own tag (see `HISTORY_CACHE_TAG`). The key holds
 * SEASON_CODE, so the next season (after its backfill) starts a fresh entry;
 * bump the version if `history_games` is ever reloaded mid-season.
 */
export const getHistoryFromDb = unstable_cache(
  loadHistory,
  ["h2h-history-v1", SEASON_CODE],
  {
    tags: [HISTORY_CACHE_TAG],
  },
);
