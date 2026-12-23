import "server-only";

import { and, eq, notInArray, sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { describeError } from "@/lib/db/errors";
import {
  gamePbp,
  games,
  people,
  playerGamePeriods,
  playerGameStats,
  shots,
} from "@/lib/db/schema";
import { EuroleagueApiError, euroleagueLiveFetch } from "@/lib/euroleague/client";
import { SEASON_CODE } from "@/lib/euroleague/config";
import { playByPlaySchema, pointsSchema } from "@/lib/euroleague/schemas";
import { isFlowOk } from "@/lib/stats/pbp/encode";

import { gamesNeedingPbp, type PbpGame, pbpRows } from "./pbpRows";
import { upsertChanged } from "./upsert";

const REQUEST_TIMEOUT_MS = 10_000;
/** Between games: the live API is behind Cloudflare, which answers bursts with 429. */
const PAUSE_MS = 1_000;

/**
 * Per run. No new game starts after `budgetMs`: the run must still mark pages
 * stale and warm them before the function is stopped at 300 s.
 */
const LIMITS = {
  full: { limit: 12, refresh: true, budgetMs: 60_000 },
  evening: { limit: 2, refresh: false, budgetMs: 20_000 },
} as const;

export type PbpSyncResult = {
  stored: number;
  /** Rows inserted or really changed. */
  changed: number;
  /** Games whose data did not pass the checks; nothing was written. */
  rejected: number;
  /** Games that threw (network, database). */
  failed: number;
  /** One line per rejected or failed game, stored in `sync_runs.error`. */
  problems: string[];
};

export const EMPTY_PBP: PbpSyncResult = {
  stored: 0,
  changed: 0,
  rejected: 0,
  failed: 0,
  problems: [],
};

/** Every game of the season with the time its play-by-play was stored. */
export async function loadPbpGames(): Promise<PbpGame[]> {
  return getDb()
    .select({
      gameCode: games.gameCode,
      round: games.round,
      utcDate: games.utcDate,
      played: games.played,
      homeClubCode: games.homeClubCode,
      awayClubCode: games.awayClubCode,
      homeScore: games.homeScore,
      awayScore: games.awayScore,
      boxScoreSyncedAt: games.boxScoreSyncedAt,
      pbpSyncedAt: gamePbp.syncedAt,
    })
    .from(games)
    .leftJoin(
      gamePbp,
      and(eq(gamePbp.seasonCode, games.seasonCode), eq(gamePbp.gameCode, games.gameCode)),
    )
    .where(eq(games.seasonCode, SEASON_CODE));
}

export type StoredPbp = {
  changed: number;
  shots: number;
  periods: number;
  lineupsOk: boolean;
  flowOk: boolean;
  issues: string[];
};

/**
 * Fetches, checks and stores one game's play-by-play, all three tables in one
 * transaction. Data that fails the checks is not written; when that happens on
 * a refresh the stored rows stay and only `synced_at` moves, so the game is not
 * asked for forever. Throws on a network or database error.
 */
export async function storeGamePbp(
  game: PbpGame,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<StoredPbp | { rejected: string[] }> {
  const db = getDb();
  const options = { timeoutMs: REQUEST_TIMEOUT_MS };
  const [plays, points, box] = await Promise.all([
    euroleagueLiveFetch("PlayByPlay", game.gameCode, playByPlaySchema, options),
    euroleagueLiveFetch("Points", game.gameCode, pointsSchema, options),
    db
      .select()
      .from(playerGameStats)
      .where(
        and(
          eq(playerGameStats.seasonCode, SEASON_CODE),
          eq(playerGameStats.gameCode, game.gameCode),
        ),
      ),
  ]);

  const markSynced = db
    .update(gamePbp)
    .set({ syncedAt: sql`now()` })
    .where(and(eq(gamePbp.seasonCode, SEASON_CODE), eq(gamePbp.gameCode, game.gameCode)));

  const rows = pbpRows(SEASON_CODE, game, { plays, points, box });
  if ("rejected" in rows) {
    if (game.pbpSyncedAt && !dryRun) await markSynced;
    return rows;
  }
  const summary = {
    shots: rows.shots.length,
    periods: rows.periods.length,
    lineupsOk: rows.pbp.lineupsOk,
    flowOk: isFlowOk(rows.pbp.events),
    issues: rows.issues,
  };
  if (dryRun) return { changed: 0, ...summary };

  const CHANGED = { changed: sql<number>`1` };
  const periodKeys = sql.join(
    rows.periods.map((r) => sql`(${r.personCode}, ${r.period})`),
    sql`, `,
  );
  const writes = [
    db
      .insert(gamePbp)
      .values({ ...rows.pbp, syncedAt: sql`now()` })
      .onConflictDoUpdate({
        target: [gamePbp.seasonCode, gamePbp.gameCode],
        // synced_at alone is not a change; `markSynced` below always moves it.
        ...upsertChanged(gamePbp, ["seasonCode", "gameCode", "syncedAt"]),
      })
      .returning(CHANGED),
    // Rows a correction removed go away, the rest are updated only if different.
    db
      .delete(shots)
      .where(
        and(
          eq(shots.seasonCode, SEASON_CODE),
          eq(shots.gameCode, game.gameCode),
          notInArray(
            shots.num,
            rows.shots.map((s) => s.num),
          ),
        ),
      )
      .returning(CHANGED),
    db
      .insert(shots)
      .values(rows.shots)
      .onConflictDoUpdate({
        target: [shots.seasonCode, shots.gameCode, shots.num],
        ...upsertChanged(shots, ["seasonCode", "gameCode", "num"]),
      })
      .returning(CHANGED),
    db
      .delete(playerGamePeriods)
      .where(
        and(
          eq(playerGamePeriods.seasonCode, SEASON_CODE),
          eq(playerGamePeriods.gameCode, game.gameCode),
          sql`(${playerGamePeriods.personCode}, ${playerGamePeriods.period}) not in (${periodKeys})`,
        ),
      )
      .returning(CHANGED),
    db
      .insert(playerGamePeriods)
      .values(rows.periods)
      .onConflictDoUpdate({
        target: [
          playerGamePeriods.seasonCode,
          playerGamePeriods.gameCode,
          playerGamePeriods.personCode,
          playerGamePeriods.period,
        ],
        ...upsertChanged(playerGamePeriods, [
          "seasonCode",
          "gameCode",
          "personCode",
          "period",
        ]),
      })
      .returning(CHANGED),
    markSynced,
  ] as const;
  // People first, so the foreign keys hold. Only code and name: the next full
  // sync fills in the rest from the roster.
  const results = await db.batch(
    rows.people.length > 0
      ? [
          db
            .insert(people)
            .values(rows.people)
            .onConflictDoNothing({ target: people.code }),
          ...writes,
        ]
      : writes,
  );
  // Only the statements with RETURNING give a list.
  const changed = results.flatMap((result) =>
    Array.isArray(result) ? result : [],
  ).length;
  return { changed, ...summary };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The play-by-play step of a sync: a few games, one at a time. It never throws
 * and never fails the sync; what went wrong is in `problems` and is tried
 * again next run. A 429 ends the step at once: the pause it asks for (2 min or
 * more) does not fit in a cron run.
 */
export async function syncPbp(
  now: Date,
  mode: keyof typeof LIMITS,
): Promise<PbpSyncResult> {
  const { budgetMs, ...pick } = LIMITS[mode];
  const deadline = Date.now() + budgetMs;
  const result: PbpSyncResult = { ...EMPTY_PBP, problems: [] };
  const problem = (text: string) => {
    result.problems.push(text);
    console.error(`[pbp] ${text}`);
  };

  try {
    const needed = gamesNeedingPbp(await loadPbpGames(), now, pick);
    for (const [i, game] of needed.entries()) {
      if (i > 0) await sleep(PAUSE_MS);
      if (Date.now() >= deadline) break;
      try {
        const stored = await storeGamePbp(game);
        if ("rejected" in stored) {
          result.rejected += 1;
          const reasons = stored.rejected.slice(0, 3).join(", ");
          problem(`game ${game.gameCode} rejected: ${reasons}`);
          continue;
        }
        result.stored += 1;
        result.changed += stored.changed;
        if (stored.issues.length > 0) {
          const issues = stored.issues.slice(0, 5).join(", ");
          console.warn(`[pbp] game ${game.gameCode} stored with issues: ${issues}`);
        }
      } catch (error) {
        result.failed += 1;
        problem(`game ${game.gameCode} failed: ${describeError(error).slice(0, 200)}`);
        if (error instanceof EuroleagueApiError && error.status === 429) break;
      }
    }
  } catch (error) {
    problem(`step failed: ${describeError(error).slice(0, 200)}`);
  }
  return result;
}
