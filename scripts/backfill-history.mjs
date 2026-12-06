// npm run db:backfill-history [-- E2024 E2025] [--dry-run]
//
// Loads results of past seasons into `history_games` for the head-to-head
// record on the game page. One API call per season, nothing else. Without
// seasons: E2000 up to the season before the current one (EUROLEAGUE_SEASON,
// default E2026, as in lib/euroleague/config.ts). Idempotent: rows are upserted
// and only real changes are written, so a second run reports 0 changed.
// --dry-run fetches and validates without touching the database.
// Reads DATABASE_URL_POOLED from .env.local (dev, node --env-file) or, for
// db:backfill-history:prod, from .env.production.local (scripts/prod-db.mjs),
// and never prints it.
import { parseArgs } from "node:util";

import { neon } from "@neondatabase/serverless";

import { z } from "zod";

import {
  checkSeasons,
  defaultSeasons,
  historySeasonSchema,
  retryAfterMs,
  toHistoryRows,
} from "./history-rows.mjs";

const API = "https://api-live.euroleague.net/v2/competitions/E/seasons";
const CURRENT_SEASON = process.env.EUROLEAGUE_SEASON ?? "E2026";
const ATTEMPTS = 3;
// The API sits behind Cloudflare, which answers 429 (error 1015) after many
// season-sized calls in a short time: keep a pause between seasons.
const PAUSE_MS = 1500;
const MAX_RETRY_AFTER_MS = 5 * 60_000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "dry-run": { type: "boolean", default: false } },
});
const dryRun = values["dry-run"];

const checked = checkSeasons(
  positionals.length > 0 ? positionals : defaultSeasons(CURRENT_SEASON),
  CURRENT_SEASON,
);
if (!checked.ok) {
  console.error(checked.error);
  process.exit(1);
}

const url = process.env.DATABASE_URL_POOLED;
if (!dryRun && !url) {
  console.error("DATABASE_URL_POOLED is not set (is it in the env file?)");
  process.exit(1);
}
const sql = dryRun ? null : neon(url);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One season's games. Without `Accept: application/json` the API answers XML,
 * and its CDN has served a cached XML body even with the header, so the
 * content type is checked and the call retried.
 */
async function fetchSeason(season) {
  let lastError = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch(`${API}/${season}/games`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
      });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && type.includes("json"))
        return historySeasonSchema.parse(await res.json());
      lastError = `HTTP ${res.status}, ${type || "no content type"}`;
      // Cloudflare rate limit (error 1015): wait as long as it asks, within reason.
      if (res.status === 429) {
        const wait = retryAfterMs(res.headers.get("retry-after"), MAX_RETRY_AFTER_MS);
        if (wait === null)
          throw new Error(`rate limited (429), try again in a few minutes`);
        console.log(`${season}: rate limited, waiting ${Math.round(wait / 1000)} s`);
        await sleep(wait);
        continue;
      }
    } catch (error) {
      if (error instanceof z.ZodError) throw error;
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (attempt < ATTEMPTS) await sleep(attempt * 1000);
  }
  throw new Error(`${season}: ${lastError}`);
}

const COLUMNS = [
  "phase",
  "stage",
  "round",
  "utc_date",
  "home_club_code",
  "away_club_code",
  "home_score",
  "away_score",
];

// One statement per season. The rows travel as one JSON parameter; the update
// runs only when a value differs, so RETURNING counts inserted or changed rows.
const UPSERT = `
  insert into history_games (season_code, game_code, ${COLUMNS.join(", ")})
  select season_code, game_code, ${COLUMNS.join(", ")}
  from json_to_recordset($1::json) as x(
    season_code text, game_code integer, phase text, stage text, round smallint,
    utc_date timestamptz, home_club_code text, away_club_code text,
    home_score smallint, away_score smallint
  )
  on conflict (season_code, game_code) do update set
    ${COLUMNS.map((c) => `${c} = excluded.${c}`).join(", ")}, updated_at = now()
  where (${COLUMNS.map((c) => `history_games.${c}`).join(", ")})
    is distinct from (${COLUMNS.map((c) => `excluded.${c}`).join(", ")})
  returning 1`;

let totalGames = 0;
let totalChanged = 0;
const failed = [];

for (const [i, season] of checked.seasons.entries()) {
  if (i > 0) await sleep(PAUSE_MS);
  try {
    const rows = toHistoryRows(season, await fetchSeason(season));
    totalGames += rows.length;
    if (dryRun) {
      console.log(`${season}: ${rows.length} games (dry run)`);
      continue;
    }
    const changed =
      rows.length > 0 ? (await sql.query(UPSERT, [JSON.stringify(rows)])).length : 0;
    totalChanged += changed;
    console.log(`${season}: ${rows.length} games, ${changed} changed`);
  } catch (error) {
    failed.push(season);
    console.error(`${season}: FAILED, ${error instanceof Error ? error.message : error}`);
  }
}

console.log(
  `Done: ${checked.seasons.length} seasons, ${totalGames} games` +
    (dryRun ? " (dry run, nothing written)" : `, ${totalChanged} rows changed`) +
    (failed.length > 0 ? `. Failed: ${failed.join(", ")} (run them again)` : ""),
);
if (failed.length > 0) process.exit(1);
