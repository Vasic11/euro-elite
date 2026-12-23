import "server-only";

import { and, eq, lt, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";

import { warmUpcomingCodes } from "@/lib/data/prerender";
import { getDb } from "@/lib/db/client";
import { describeError } from "@/lib/db/errors";
import { DB_CACHE_TAG } from "@/lib/db/queries";
import {
  clubs,
  games,
  people,
  playerGameStats,
  rosterStints,
  syncRuns,
} from "@/lib/db/schema";
import { euroleagueFetch } from "@/lib/euroleague/client";
import { COMPETITION_CODE, SEASON_CODE } from "@/lib/euroleague/config";
import { mapLimit } from "@/lib/euroleague/mapLimit";
import {
  clubsResponseSchema,
  syncBoxScoreResponseSchema,
  syncClubPeopleResponseSchema,
  syncScheduleResponseSchema,
  type SyncScheduleGameDto,
} from "@/lib/euroleague/schemas";

import { claimResult, staleRunCutoff } from "./claim";
import { EVENING_RECENT_MS, isGameEvening } from "./evening";
import { EMPTY_PBP, syncPbp, type PbpSyncResult } from "./pbp";
import {
  boxScoreRows,
  gamesNeedingBoxScore,
  parseApiDate,
  rosterRows,
  toClubRow,
  toGameRow,
} from "./rows";
import { shouldInvalidateCache, upsertChanged } from "./upsert";
import { EMPTY_TOUCHED, type SyncTouched, type TouchedGame } from "./warm";

const seasonPath = `/competitions/${COMPETITION_CODE}/seasons/${SEASON_CODE}`;

/** The sync must see the API as it is now, never a cached response. */
const FRESH = { revalidate: 0 };

export type SyncStatus = "ok" | "partial" | "failed";

/**
 * full: clubs, rosters, schedule, box scores from the last 3 days (hourly and
 * nightly). evening: schedule and box scores from the last 6 h only, every
 * 15 min while games are on (`/api/cron/sync-evening`).
 */
export type SyncMode = "full" | "evening";

/** A run that did nothing: another sync was in progress, or no game tonight. */
export type SyncSkipped = { status: "skipped"; skipped: "overlap" | "no-games" };

export type SyncResult = {
  runId: number;
  status: SyncStatus;
  clubs: number;
  people: number;
  stints: number;
  games: number;
  boxScoresSynced: number;
  boxScoresFailed: number;
  /** Rows the sync inserted or really changed; unchanged upserts are not counted. */
  rowsChanged: number;
  /** Whether cached pages were marked stale (only when rowsChanged > 0). */
  cacheInvalidated: boolean;
  /** Games whose box score rows changed and the players in them, for warming pages. */
  touched: SyncTouched;
  /** Play-by-play, apart from everything above: it never changes `status`. */
  pbp: PbpSyncResult;
  error?: string;
};

/**
 * Running count of changed rows, shared by every step, plus the games and
 * players those changes touched. A counter instead of a return value so rows
 * written before a failure are still counted.
 */
type Changes = { rows: number; touched: SyncTouched };

/** Every upsert returns this one column, only for rows inserted or changed. */
const CHANGED = { changed: sql<number>`1` };

async function syncClubsAndRosters(changes: Changes) {
  const db = getDb();
  const clubList = (
    await euroleagueFetch(`/v2${seasonPath}/clubs`, clubsResponseSchema, FRESH)
  ).data;

  const changedClubs = await db
    .insert(clubs)
    .values(clubList.map(toClubRow))
    .onConflictDoUpdate({ target: clubs.code, ...upsertChanged(clubs, ["code"]) })
    .returning(CHANGED);
  changes.rows += changedClubs.length;

  const rosters = await mapLimit(clubList, 8, (club) =>
    euroleagueFetch(
      `/v2${seasonPath}/clubs/${encodeURIComponent(club.code)}/people`,
      syncClubPeopleResponseSchema,
      FRESH,
    ),
  );
  const { people: personRows, stints } = rosterRows(SEASON_CODE, rosters.flat());

  // People before stints (foreign key), both in one transaction.
  const [changedPeople, changedStints] = await db.batch([
    db
      .insert(people)
      .values(personRows)
      .onConflictDoUpdate({ target: people.code, ...upsertChanged(people, ["code"]) })
      .returning(CHANGED),
    db
      .insert(rosterStints)
      .values(stints)
      .onConflictDoUpdate({
        target: [
          rosterStints.seasonCode,
          rosterStints.clubCode,
          rosterStints.personCode,
          rosterStints.role,
          rosterStints.startDate,
        ],
        ...upsertChanged(rosterStints, [
          "id",
          "seasonCode",
          "clubCode",
          "personCode",
          "role",
          "startDate",
        ]),
      })
      .returning(CHANGED),
  ]);
  changes.rows += changedPeople.length + changedStints.length;

  return { clubs: clubList.length, people: personRows.length, stints: stints.length };
}

/** The season schedule from the API, newest first. */
async function fetchSchedule(): Promise<SyncScheduleGameDto[]> {
  return (
    await euroleagueFetch(`/v2${seasonPath}/games`, syncScheduleResponseSchema, FRESH)
  ).data;
}

async function syncSchedule(
  changes: Changes,
  now: Date,
  schedule?: SyncScheduleGameDto[],
) {
  const db = getDb();
  const rows = (schedule ?? (await fetchSchedule())).map((g) =>
    toGameRow(SEASON_CODE, g),
  );
  // Games about to start, for the warm-up: their pages are not all built ahead.
  changes.touched.upcoming = warmUpcomingCodes(
    rows.map((r) => ({ ...r, date: r.utcDate.toISOString() })),
    now.getTime(),
  );

  const changedGames = await db
    .insert(games)
    .values(rows)
    .onConflictDoUpdate({
      target: [games.seasonCode, games.gameCode],
      // boxScoreSyncedAt is not in the row, so excluded would be null: keep the stored value.
      ...upsertChanged(games, ["seasonCode", "gameCode", "boxScoreSyncedAt"]),
    })
    .returning(CHANGED);
  changes.rows += changedGames.length;

  return rows.length;
}

/** Fetches and stores one game's box score; true if it was stored. */
async function syncBoxScore(
  game: { gameCode: number; round: number; phase: string; utcDate: Date } & Pick<
    TouchedGame,
    "homeClubCode" | "awayClubCode"
  >,
  changes: Changes,
): Promise<boolean> {
  const db = getDb();
  try {
    const box = await euroleagueFetch(
      `/v3${seasonPath}/games/${game.gameCode}/stats`,
      syncBoxScoreResponseSchema,
      FRESH,
    );
    const rows = boxScoreRows(SEASON_CODE, game, box);
    if (rows.stats.length === 0) {
      // A played game without players is not a box score we want to mark as done.
      console.error(`Box score for game ${game.gameCode} has no players`);
      return false;
    }

    // One transaction: people first (so the foreign key holds for a player
    // missing from the rosters; existing rows are left as they are), then the
    // stats, then the mark. The mark also checks `played` in SQL and is not
    // counted as a change: it is bookkeeping, no page shows it.
    const [newPeople, changedStats] = await db.batch([
      db
        .insert(people)
        .values(rows.people)
        .onConflictDoNothing({ target: people.code })
        .returning(CHANGED),
      db
        .insert(playerGameStats)
        .values(rows.stats)
        .onConflictDoUpdate({
          target: [
            playerGameStats.seasonCode,
            playerGameStats.gameCode,
            playerGameStats.personCode,
          ],
          ...upsertChanged(playerGameStats, ["seasonCode", "gameCode", "personCode"]),
        })
        .returning({ personCode: playerGameStats.personCode }),
      db
        .update(games)
        .set({ boxScoreSyncedAt: sql`now()` })
        .where(
          and(
            eq(games.seasonCode, SEASON_CODE),
            eq(games.gameCode, game.gameCode),
            eq(games.played, true),
          ),
        ),
    ]);
    changes.rows += newPeople.length + changedStats.length;
    if (changedStats.length > 0) touch(changes.touched, game, rows.stats, changedStats);
    return true;
  } catch (error) {
    // Skipped, not fatal: the game stays unsynced and is retried next run.
    console.error(
      `Box score for game ${game.gameCode} failed to sync`,
      describeError(error),
    );
    return false;
  }
}

/**
 * Records a game whose stats rows changed, and those of its players who
 * played (seconds > 0): their pages are the ones worth warming.
 */
function touch(
  touched: SyncTouched,
  game: Parameters<typeof syncBoxScore>[0],
  stats: { personCode: string; seconds: number }[],
  changed: { personCode: string }[],
) {
  touched.games.push({
    gameCode: game.gameCode,
    round: game.round,
    phase: game.phase,
    utcDate: game.utcDate.toISOString(),
    homeClubCode: game.homeClubCode,
    awayClubCode: game.awayClubCode,
  });
  const changedCodes = new Set(changed.map((row) => row.personCode));
  for (const line of stats) {
    if (line.seconds > 0 && changedCodes.has(line.personCode)) {
      touched.players.push(line.personCode);
    }
  }
}

async function syncBoxScores(now: Date, mode: SyncMode, changes: Changes) {
  const db = getDb();
  const stored = await db
    .select({
      gameCode: games.gameCode,
      round: games.round,
      phase: games.phase,
      played: games.played,
      utcDate: games.utcDate,
      boxScoreSyncedAt: games.boxScoreSyncedAt,
      homeClubCode: games.homeClubCode,
      awayClubCode: games.awayClubCode,
    })
    .from(games)
    .where(eq(games.seasonCode, SEASON_CODE));

  const needed =
    mode === "evening"
      ? gamesNeedingBoxScore(stored, now, EVENING_RECENT_MS)
      : gamesNeedingBoxScore(stored, now);
  const results = await mapLimit(needed, 8, (game) => syncBoxScore(game, changes));
  const synced = results.filter(Boolean).length;
  return { synced, failed: results.length - synced };
}

/**
 * Claims the single `running` row (partial unique index
 * `sync_runs_one_running`), in one transaction: first a `running` row of a
 * run that died is marked failed, then the insert either gets the row or
 * conflicts because another sync is in progress.
 */
async function claimRun(now: Date) {
  const db = getDb();
  const [, inserted] = await db.batch([
    db
      .update(syncRuns)
      .set({
        status: "failed",
        finishedAt: sql`now()`,
        error: sql`coalesce(${syncRuns.error}, 'stale')`,
      })
      .where(
        and(eq(syncRuns.status, "running"), lt(syncRuns.startedAt, staleRunCutoff(now))),
      ),
    db
      .insert(syncRuns)
      .values({ status: "running" })
      .onConflictDoNothing()
      .returning({ id: syncRuns.id }),
  ]);
  return claimResult(inserted);
}

/**
 * Sync from the EuroLeague API into the database: in `full` mode clubs,
 * rosters, schedule, then box scores of played games that are missing or
 * from the last 3 days; in `evening` mode only the schedule (passed in when
 * the caller already has it) and box scores from the last 6 h. Both end with
 * a few games of play-by-play (`syncPbp`).
 * Every write is an upsert, so running it twice is harmless; two at once are
 * prevented by `claimRun`.
 */
export async function runSync(
  options: { now?: Date; mode?: SyncMode; schedule?: SyncScheduleGameDto[] } = {},
): Promise<SyncResult | SyncSkipped> {
  const { now = new Date(), mode = "full", schedule } = options;
  const db = getDb();
  const claim = await claimRun(now);
  if ("skipped" in claim) return { status: "skipped", skipped: claim.skipped };
  const run = { id: claim.runId };

  const result: SyncResult = {
    runId: run.id,
    status: "failed",
    clubs: 0,
    people: 0,
    stints: 0,
    games: 0,
    boxScoresSynced: 0,
    boxScoresFailed: 0,
    rowsChanged: 0,
    cacheInvalidated: false,
    touched: EMPTY_TOUCHED,
    pbp: EMPTY_PBP,
  };
  const changes: Changes = { rows: 0, touched: { games: [], players: [] } };

  try {
    if (mode === "full") Object.assign(result, await syncClubsAndRosters(changes));
    result.games = await syncSchedule(changes, now, schedule);
    const box = await syncBoxScores(now, mode, changes);
    result.boxScoresSynced = box.synced;
    result.boxScoresFailed = box.failed;
    result.status = box.failed === 0 ? "ok" : "partial";
    // Not in `changes` on purpose: no page reads the play-by-play yet, so new
    // rows must not mark pages stale or warm them (each costs Runtime Cache).
    // The PR that makes the game page read it adds `pbp.changed` to
    // `changes.rows` and the games to `touched`, and bumps the cache key.
    // Status stays as it was: /api/health needs an "ok" run every 36 h, which
    // one game with bad play-by-play would block.
    result.pbp = await syncPbp(now, mode);
    if (result.pbp.problems.length > 0) {
      result.error = `PBP: ${result.pbp.problems.join("; ")}`.slice(0, 500);
    }
  } catch (error) {
    result.status = "failed";
    result.error = describeError(error);
    console.error("Sync failed", result.error);
  }
  result.rowsChanged = changes.rows;
  result.touched = changes.touched;
  result.cacheInvalidated = shouldInvalidateCache(changes.rows);

  await db
    .update(syncRuns)
    .set({
      status: result.status,
      finishedAt: sql`now()`,
      gamesSynced: result.boxScoresSynced,
      boxScoresFailed: result.boxScoresFailed,
      rowsChanged: result.rowsChanged,
      cacheInvalidated: result.cacheInvalidated,
      error: result.error ?? null,
    })
    .where(eq(syncRuns.id, run.id));

  // Cached pages never expire on a timer; they go stale only here, and only
  // when the database really changed (every stale entry is a cache write on
  // the next visit). "max" = the next visitor still gets the old page
  // instantly while the new one renders in the background.
  if (result.cacheInvalidated) revalidateTag(DB_CACHE_TAG, "max");

  return result;
}

/**
 * The 15-minute evening sync: one API request decides whether a game is on
 * or just ended (`isGameEvening`); if not, it stops without a database query.
 */
export async function runEveningSync(
  now = new Date(),
): Promise<SyncResult | SyncSkipped> {
  const schedule = await fetchSchedule();
  const games = schedule.flatMap((g) => {
    const utcDate = parseApiDate(g.utcDate);
    return utcDate ? [{ utcDate, played: g.played }] : [];
  });
  if (!isGameEvening(games, now)) return { status: "skipped", skipped: "no-games" };
  return runSync({ now, mode: "evening", schedule });
}

/** Stores a finished warming on its sync run (Hobby keeps runtime logs only 1 h). */
export async function recordWarming(
  runId: number,
  columns: { warmed: number; warmFailed: number; warmUnits: number; warmMs: number },
) {
  await getDb().update(syncRuns).set(columns).where(eq(syncRuns.id, runId));
}
