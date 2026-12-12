import "server-only";

import { and, inArray, lt, or } from "drizzle-orm";
import { unstable_cache } from "next/cache";

import { SEASON_CODE } from "@/lib/euroleague/config";
import {
  type FinalFourStage,
  type PairHistory,
  historyCodes,
  summarizePair,
} from "@/lib/stats/h2h";

import { getDb } from "./client";
import { historyGames } from "./schema";

/**
 * Cache tag of the head-to-head history. Deliberately NOT `DB_CACHE_TAG`: past
 * seasons never change, so the sync's `revalidateTag("db")` must not throw
 * these entries away and pay for rebuilding them after every game night.
 */
export const HISTORY_CACHE_TAG = "history";

/**
 * Past meetings of one pair, from `pairKey` ("BAR|MAD"). Reads only the
 * games between the two codes (and their aliases, see `historyCodes`);
 * `summarizePair` applies `CLUB_ALIASES`, so Ülkerspor's games never count
 * for Fenerbahçe.
 */
async function loadPairHistory(pair: string): Promise<PairHistory | null> {
  const [a, b] = pair.split("|");
  const codesA = historyCodes(a);
  const codesB = historyCodes(b);
  const rows = await getDb()
    .select()
    .from(historyGames)
    .where(
      and(
        // Only past seasons, even if a backfill ever ran for the current one.
        lt(historyGames.seasonCode, SEASON_CODE),
        or(
          and(
            inArray(historyGames.homeClubCode, codesA),
            inArray(historyGames.awayClubCode, codesB),
          ),
          and(
            inArray(historyGames.homeClubCode, codesB),
            inArray(historyGames.awayClubCode, codesA),
          ),
        ),
      ),
    );

  return summarizePair(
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
    a,
    b,
  );
}

/**
 * Head-to-head record of one pair of clubs from past seasons, ONE small entry
 * per pair (~1-2 KB; the argument, the sorted `pairKey`, is part of the key).
 * v1 was one ~214 KB entry for every pair, read whole by each game page. Its
 * own tag (see `HISTORY_CACHE_TAG`); the key holds SEASON_CODE, so the next
 * season (after its backfill) starts fresh entries; bump the version if
 * `history_games` is ever reloaded mid-season.
 */
export const getPairHistoryFromDb = unstable_cache(
  loadPairHistory,
  ["h2h-history-v2", SEASON_CODE],
  { tags: [HISTORY_CACHE_TAG] },
);
