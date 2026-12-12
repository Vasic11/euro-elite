import "server-only";

import { cache } from "react";

import { getPairHistoryFromDb } from "@/lib/db/history";
import { SEASON_CODE } from "@/lib/euroleague/config";
import { type HeadToHead, mergeHeadToHead, pairKey } from "@/lib/stats/h2h";

import { getSeason } from "./season";
import type { GameDetail } from "./types";

const getPairHistory = cache(getPairHistoryFromDb);

/**
 * Head-to-head of the game's two clubs: the cached history of past seasons
 * for this pair plus this season's meetings from the season entry.
 */
export async function getHeadToHead(game: GameDetail): Promise<HeadToHead> {
  const home = game.home.team.code;
  const away = game.away.team.code;
  const [history, season] = await Promise.all([
    getPairHistory(pairKey(home, away)),
    getSeason(),
  ]);
  return mergeHeadToHead({
    history: history ?? undefined,
    schedule: season.schedule,
    home,
    away,
    gameCode: game.gameCode,
    season: SEASON_CODE,
  });
}
