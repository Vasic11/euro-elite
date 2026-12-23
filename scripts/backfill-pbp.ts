// npm run db:backfill-pbp [-- --dry-run] [--limit 5] [--game 144]
//
// Stores the play-by-play and shots of played games that have none, oldest
// first, with the same code as the sync (lib/sync/pbp.ts). Every game is its
// own transaction, so it can be stopped (Ctrl+C) and started again: stored
// games are skipped. Only games whose box score is in the database.
// --game fetches one game again even if it is stored; --dry-run writes nothing.
// Ends with the real size of the tables.
//
// Runs through tsx, for TypeScript and the "@/" alias, with
// --conditions=react-server, which makes "server-only" an empty module as in
// Next. Reads DATABASE_URL_POOLED from .env.local (dev) or, for :prod, from
// .env.production.local (scripts/prod-db.mjs), and never prints it.
import { parseArgs } from "node:util";

import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { describeError } from "@/lib/db/errors";
import { EuroleagueApiError } from "@/lib/euroleague/client";
import { loadPbpGames, storeGamePbp } from "@/lib/sync/pbp";
import { gamesNeedingPbp, type PbpGame } from "@/lib/sync/pbpRows";

import { formatBytes, politeDelay } from "./live-state.mjs";

/** 64 games at this pace gave no 429 (Dec 2026). */
const PAUSE_MS = 1_500;
const ATTEMPTS = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One game; a 429 waits as the recorder does (2 min or `Retry-After`) and tries again. */
async function store(game: PbpGame, dryRun: boolean) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await storeGamePbp(game, { dryRun });
    } catch (error) {
      const limited = error instanceof EuroleagueApiError && error.status === 429;
      if (!limited || attempt === ATTEMPTS) throw error;
      const { delayMs } = politeDelay({
        intervalMs: PAUSE_MS,
        now: Date.now(),
        responses: [{ status: 429, retryAfter: error.retryAfter }],
      });
      console.log(`  rate limited (429), waiting ${Math.round(delayMs / 1000)} s`);
      await sleep(delayMs);
    }
  }
}

async function printSizes() {
  const { rows } = await getDb().execute<{ name: string; bytes: string; games: string }>(
    sql`
      select t.name, pg_total_relation_size(t.name::regclass) as bytes,
        (select count(*) from game_pbp) as games
      from (values ('game_pbp'), ('shots'), ('player_game_periods')) as t(name)
      union all
      select 'whole database', pg_database_size(current_database()), 0`,
  );
  console.log("\nSize with indexes:");
  for (const row of rows) {
    console.log(`  ${row.name.padEnd(20)} ${formatBytes(Number(row.bytes))}`);
  }
  const stored = Number(rows[0]?.games ?? 0);
  if (stored > 0) {
    const total = rows.slice(0, 3).reduce((sum, row) => sum + Number(row.bytes), 0);
    console.log(
      `  ${stored} games stored, ${formatBytes(total / stored)} per game, ` +
        `about ${formatBytes((total / stored) * 400)} for a season of 400`,
    );
  }
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      limit: { type: "string" },
      game: { type: "string" },
    },
  });
  const dryRun = values["dry-run"];
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  if (!(limit > 0)) throw new Error("--limit must be a positive number");

  const games = await loadPbpGames();
  let todo: PbpGame[];
  if (values.game !== undefined) {
    todo = games.filter(
      (g) => g.gameCode === Number(values.game) && g.played && g.boxScoreSyncedAt,
    );
    if (todo.length === 0) {
      throw new Error(`Game ${values.game} is not played or has no box score`);
    }
  } else {
    todo = gamesNeedingPbp(games, new Date(), { limit: Infinity, refresh: false })
      .reverse()
      .slice(0, limit);
  }

  const stored = games.filter((g) => g.pbpSyncedAt).length;
  console.log(
    `${stored} games already stored, ${todo.length} to do${dryRun ? " (dry run)" : ""}`,
  );

  const rejected: string[] = [];
  const failed: string[] = [];
  let changed = 0;
  for (const [i, game] of todo.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    const label = `${String(i + 1).padStart(3)}/${todo.length}  game ${game.gameCode} R${game.round}`;
    try {
      const result = await store(game, dryRun);
      if ("rejected" in result) {
        rejected.push(`game ${game.gameCode}: ${result.rejected.join(", ")}`);
        console.log(`${label}  REJECTED`);
        continue;
      }
      changed += result.changed;
      console.log(
        `${label}  ${result.shots} shots, ${result.periods} periods, ` +
          `${result.changed} rows changed, lineups ${result.lineupsOk ? "ok" : "NOT ok"}${result.flowOk ? "" : ", flow NOT ok"}`,
      );
      if (result.issues.length > 0) console.log(`       ${result.issues.join(", ")}`);
    } catch (error) {
      failed.push(`game ${game.gameCode}: ${describeError(error)}`);
      console.log(`${label}  FAILED`);
      if (error instanceof EuroleagueApiError && error.status === 429) {
        console.log("Still rate limited, stopping. Run it again later to continue.");
        break;
      }
    }
  }

  console.log(
    `\nDone: ${changed} rows changed, ${rejected.length} rejected, ${failed.length} failed`,
  );
  for (const line of rejected) console.log(`  rejected ${line}`);
  for (const line of failed) console.log(`  failed   ${line}`);
  if (!dryRun) await printSizes();
  return failed.length > 0 ? 1 : 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    // Driver errors can contain the connection string; describeError removes it.
    console.error(describeError(error));
    process.exitCode = 1;
  },
);
