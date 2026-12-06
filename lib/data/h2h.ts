import "server-only";

import { cache } from "react";

import { getHistoryFromDb } from "@/lib/db/history";
import { SEASON_CODE } from "@/lib/euroleague/config";
import { type HeadToHead, mergeHeadToHead, pairKey } from "@/lib/stats/h2h";

import { getSeason } from "./season";
import type { GameDetail } from "./types";

const getHistory = cache(getHistoryFromDb);

/**
 * Head-to-head of the game's two clubs: the cached history of past seasons
 * plus this season's meetings from the season entry. No query of its own.
 */
export async function getHeadToHead(game: GameDetail): Promise<HeadToHead> {
  const [history, season] = await Promise.all([getHistory(), getSeason()]);
  const home = game.home.team.code;
  const away = game.away.team.code;
  return mergeHeadToHead({
    history: history[pairKey(home, away)],
    schedule: season.schedule,
    home,
    away,
    gameCode: game.gameCode,
    season: SEASON_CODE,
  });
}
