// Pure helpers for scripts/backfill-history.mjs: validate one season of
// /v2/competitions/E/seasons/{s}/games and turn it into `history_games` rows.
// No I/O here, so it is tested (history-rows.test.ts).
import { z } from "zod";

/** The first season the API has games for (2000-01); E1996–E1999 return `data: []`. */
export const FIRST_HISTORY_SEASON = "E2000";

const sideSchema = z.object({
  club: z.object({ code: z.string() }),
  score: z.number(),
});

/**
 * Only the fields the history needs. `winner` is deliberately left out: in the
 * API it is the season's champion, not the game's winner.
 */
const historyGameSchema = z.object({
  gameCode: z.number(),
  played: z.boolean(),
  round: z.number(),
  utcDate: z.string(),
  phaseType: z.object({ code: z.string() }),
  group: z.object({ rawName: z.string().nullish() }).nullish(),
  local: sideSchema,
  road: sideSchema,
});

export const historySeasonSchema = z.object({ data: z.array(historyGameSchema) });

/** "E2024" -> 2024; null for anything else. */
export function seasonYear(season) {
  const match = /^E(\d{4})$/.exec(season);
  return match ? Number(match[1]) : null;
}

/**
 * Seasons the backfill may write: valid codes strictly before the current
 * season (the current one lives in `games`; storing it here would count its
 * games twice). Returns the error for the first bad one.
 * @param {string[]} seasons
 * @param {string} currentSeason
 * @returns {{ ok: true, seasons: string[] } | { ok: false, error: string }}
 */
export function checkSeasons(seasons, currentSeason) {
  const current = seasonYear(currentSeason);
  if (current === null)
    return { ok: false, error: `Bad current season "${currentSeason}"` };
  for (const s of seasons) {
    const year = seasonYear(s);
    if (year === null) return { ok: false, error: `Bad season "${s}" (expected E2024)` };
    if (year < seasonYear(FIRST_HISTORY_SEASON))
      return {
        ok: false,
        error: `${s}: the API has no games before ${FIRST_HISTORY_SEASON}`,
      };
    if (year >= current)
      return {
        ok: false,
        error: `${s}: only seasons before ${currentSeason} (the current one is in "games")`,
      };
  }
  return { ok: true, seasons };
}

/** Every season from FIRST_HISTORY_SEASON up to the one before `currentSeason`. */
export function defaultSeasons(currentSeason) {
  const current = seasonYear(currentSeason);
  const seasons = [];
  for (let y = seasonYear(FIRST_HISTORY_SEASON); y < current; y++) seasons.push(`E${y}`);
  return seasons;
}

/**
 * How long to wait after a 429, from its `Retry-After` header (seconds).
 * null = no usable value or longer than `maxMs`: give up instead of waiting.
 * @param {string | null} header
 */
export function retryAfterMs(header, maxMs = 5 * 60_000) {
  if (header === null || !/^\d+$/.test(header.trim())) return null;
  const ms = Number(header.trim()) * 1000;
  return ms <= maxMs ? ms : null;
}

/**
 * Final Four game from `group.rawName`, which is untidy in the API:
 * "CHAMPIONSHIP GAME ", "CHAMPIONSHIP GAME \t", "3RD PLACE GAME",
 * "THIRD PLACE GAME", "Semifinal A", "SEMIFINAL B ".
 * @returns {"final" | "semifinal" | "third" | null}
 */
export function finalFourStage(rawName) {
  const name = (rawName ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  if (name.includes("semifinal")) return "semifinal";
  if (name.includes("third place") || name.includes("3rd place")) return "third";
  if (name.includes("championship") || name === "final") return "final";
  return null;
}

/**
 * Rows for `history_games` (snake_case, the column names, for
 * `json_to_recordset`). Unplayed games are skipped: E2019 was stopped (0-0
 * placeholders) and E2021 had cancelled games. Forfeits stay as the API has
 * them (20-0). One row per game code.
 * @param {string} season
 * @param {z.infer<typeof historySeasonSchema>} response
 */
export function toHistoryRows(season, response) {
  const byCode = new Map();
  for (const g of response.data) {
    if (!g.played) continue;
    const phase = g.phaseType.code.trim();
    byCode.set(g.gameCode, {
      season_code: season,
      game_code: g.gameCode,
      phase,
      stage: phase === "FF" ? finalFourStage(g.group?.rawName) : null,
      round: g.round,
      utc_date: g.utcDate,
      home_club_code: g.local.club.code.trim(),
      away_club_code: g.road.club.code.trim(),
      home_score: g.local.score,
      away_score: g.road.score,
    });
  }
  return [...byCode.values()];
}
