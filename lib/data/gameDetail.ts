import "server-only";

import { cache } from "react";

import { getGameFromDb } from "@/lib/db/queries";
import { lastCompletedRound } from "@/lib/stats/game";

import type { GameDetail } from "./types";
import { getSeason } from "./season";

/** "123" -> 123; anything that is not a plain positive integer -> null. */
function parseGameCode(code: string): number | null {
  return /^[1-9]\d{0,5}$/.test(code) ? Number(code) : null;
}

/**
 * One game of this season, or null. The code is checked against the season's
 * schedule (already cached) first, so a made-up URL never reaches the
 * database or writes a cache entry for nothing.
 */
export const getGame = cache(async (code: string): Promise<GameDetail | null> => {
  const gameCode = parseGameCode(code);
  if (gameCode == null) return null;
  const { schedule } = await getSeason();
  if (!schedule.some((g) => g.gameCode === gameCode)) return null;
  return getGameFromDb(gameCode);
});

/** Codes of every played game, for prerendering. */
export async function getPlayedGameCodes(): Promise<string[]> {
  const { schedule } = await getSeason();
  return schedule.filter((g) => g.played).map((g) => String(g.gameCode));
}

/** The games of the last round in which every game is played. */
export async function getLastRound() {
  return lastCompletedRound((await getSeason()).schedule);
}
