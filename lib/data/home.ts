import "server-only";

import { cache } from "react";

import { getGameFromDb } from "@/lib/db/queries";
import type { Player } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { lastCompletedRound } from "@/lib/stats/game";
import { type PlayerOfRound, playerOfTheRound } from "@/lib/stats/playerOfRound";
import { currentRound, gamesOfRound } from "@/lib/stats/rounds";

import { getPlayers } from "./players";
import { getSeason } from "./season";

export type HomeRound = { round: number; games: ScheduledGame[] };

/**
 * The two rounds the home page switches between: the last one with every game
 * played, and the round after it. Not `nextRound()`: one postponed game would
 * make that an old round. Before the first round is over only `next` is set
 * (the current round); after the last one only `last`.
 */
export const getHomeRounds = cache(
  async (): Promise<{ last: HomeRound | null; next: HomeRound | null }> => {
    const { schedule } = await getSeason();
    const lastGames = lastCompletedRound(schedule);
    const last =
      lastGames.length > 0 ? { round: lastGames[0].round, games: lastGames } : null;

    const nextNumber = last ? last.round + 1 : currentRound(schedule);
    const nextGames = nextNumber == null ? [] : gamesOfRound(schedule, nextNumber);
    const next = nextGames.length > 0 ? { round: nextNumber!, games: nextGames } : null;

    return { last, next };
  },
);

export type RoundStar = PlayerOfRound & {
  round: number;
  /** What the photo panel draws; the club is the one he played for that round. */
  person: Pick<Player, "name" | "imageUrl" | "jerseyNumber" | "team">;
  /** Profile link, or null if he is no longer on a roster. */
  href: string | null;
};

/**
 * Best single-game PIR of the last completed round. Reads the per-game cache
 * entries (`game-v3`) the game pages already use, so no new cache key and, in
 * steady state, no new database query.
 */
export async function getPlayerOfTheRound(): Promise<RoundStar | null> {
  const { last } = await getHomeRounds();
  if (!last) return null;

  const [details, players, season] = await Promise.all([
    Promise.all(last.games.map((g) => getGameFromDb(g.gameCode))),
    getPlayers(),
    getSeason(),
  ]);
  const best = playerOfTheRound(details.filter((d) => d != null));
  if (!best) return null;

  const active = players.find((p) => p.code === best.personCode);
  // Someone who left the league: photo from his latest roster entry.
  const entry = season.roster
    .filter((e) => e.personCode === best.personCode && e.role === "J")
    .toSorted((a, b) => (b.startDate ?? 0) - (a.startDate ?? 0))[0];

  return {
    ...best,
    round: last.round,
    person: {
      name: active?.name ?? best.name,
      imageUrl: active?.imageUrl ?? entry?.imageUrl ?? null,
      jerseyNumber: active?.jerseyNumber ?? entry?.jerseyNumber ?? null,
      team: best.team,
    },
    href: active ? `/players/${active.code}` : null,
  };
}
