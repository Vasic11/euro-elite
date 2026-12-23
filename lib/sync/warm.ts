/**
 * Which pages to warm after a sync that changed rows, and what that is
 * estimated to cost. Pure: no fetch, no env, tested in warm.test.ts.
 *
 * Why warm at all: the sync marks every page stale with
 * `revalidateTag("db", "max")`, so the first visitor of each page still gets
 * the old version while the new one renders. Requesting the pages people open
 * first (and the ones the new games changed) right after the sync lets that
 * stale request be ours instead of a visitor's.
 */
import { WARM_UPCOMING_MAX } from "@/lib/data/prerender";
import { dayKey } from "@/lib/euroleague/format";
import { monthForRound } from "@/lib/stats/mvpMonths";

/** A game whose box score rows changed in this sync. */
export type TouchedGame = {
  gameCode: number;
  round: number;
  phase: string;
  /** ISO time, as the schedule stores it. */
  utcDate: string;
  homeClubCode: string;
  awayClubCode: string;
};

/** What a sync changed, as far as the pages to warm are concerned. */
export type SyncTouched = {
  games: TouchedGame[];
  /** Players with seconds > 0 in those games (DNP players are not warmed). */
  players: string[];
  /**
   * Unplayed games tipping off within 24 h (`warmUpcomingCodes`), earliest
   * first: game pages are no longer all built ahead, so the warm-up renders
   * the next games before their visitors arrive. Only the first
   * `WARM_UPCOMING_MAX` are used.
   */
  upcoming?: number[];
};

export const EMPTY_TOUCHED: SyncTouched = { games: [], players: [] };

export type WarmKind = "global" | "mvp" | "game" | "club" | "player";

export type WarmPath = { path: string; kind: WarmKind };

/**
 * Most pages warmed after one sync. Two games need about 68 (10 global and MVP,
 * 2 games, up to 10 upcoming, 4 clubs, ~42 players), so 60 cut the last players.
 */
export const WARM_LIMIT = 90;

/**
 * Estimated Runtime Cache reads of one render, in Vercel's 8 KB units:
 * season entry ~160 KB = 20; mvp ~60 KB = 8; game ~10 KB = 2; player-games
 * ~3 (see CLAUDE.md "Data flow"). An estimate to watch the trend in the log,
 * not a bill: the real numbers are on Vercel → Usage.
 */
export const UNITS_PER_RENDER: Record<WarmKind, number> = {
  global: 20,
  mvp: 28,
  game: 22,
  club: 20,
  player: 23,
};

/** Pages every sync with changes refreshes, whatever games it touched. */
const GLOBAL_PATHS = ["/", "/games", "/standings", "/stats", "/players", "/teams"];

/**
 * Pages to warm, most visited first: global pages (with the rounds, days and
 * MVP months of the touched games), then the touched games, then up to
 * `WARM_UPCOMING_MAX` upcoming games, then the touched games' clubs, then
 * players who played. Without duplicates, cut at `limit`.
 */
export function warmPaths(touched: SyncTouched, limit = WARM_LIMIT): WarmPath[] {
  const out: WarmPath[] = [];
  const seen = new Set<string>();
  const add = (path: string, kind: WarmKind) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ path, kind });
  };

  // The sync lists games in the order their box scores finished; newest first
  // matters when a backlog of games does not fit the limit.
  const games = [...touched.games].sort((a, b) => b.utcDate.localeCompare(a.utcDate));

  for (const path of GLOBAL_PATHS) add(path, "global");
  for (const g of games) add(`/games/round/${g.round}`, "global");
  for (const g of games) add(`/games/date/${dayKey(g.utcDate)}`, "global");
  add("/mvp", "mvp");
  for (const g of games) {
    const month = g.phase === "RS" ? monthForRound(g.round) : null;
    if (month) add(`/mvp/${month.key}`, "mvp");
  }
  for (const g of games) add(`/games/${g.gameCode}`, "game");
  for (const code of (touched.upcoming ?? []).slice(0, WARM_UPCOMING_MAX)) {
    add(`/games/${code}`, "game");
  }
  for (const g of games) {
    add(`/teams/${g.homeClubCode.toLowerCase()}`, "club");
    add(`/teams/${g.awayClubCode.toLowerCase()}`, "club");
  }
  for (const code of touched.players) add(`/players/${code}`, "player");

  return out.slice(0, Math.max(0, limit));
}

export type WarmEstimate = {
  units: number;
  byKind: Record<WarmKind, { pages: number; units: number }>;
};

/** Summed estimate for the pages that were warmed. */
export function estimateUnits(paths: WarmPath[]): WarmEstimate {
  const byKind = {
    global: { pages: 0, units: 0 },
    mvp: { pages: 0, units: 0 },
    game: { pages: 0, units: 0 },
    club: { pages: 0, units: 0 },
    player: { pages: 0, units: 0 },
  };
  let units = 0;
  for (const { kind } of paths) {
    byKind[kind].pages++;
    byKind[kind].units += UNITS_PER_RENDER[kind];
    units += UNITS_PER_RENDER[kind];
  }
  return { units, byKind };
}

/**
 * `[warm]` log line: "warmed=48 failed=0 ms=14200 units≈1080 (global 10/200, ...)",
 * kinds as pages/units. `skipped=` (deadline) and `gate=timeout` (`/` never
 * came back stale) appear only when they happen.
 */
export function warmLogLine(result: {
  warmed: WarmPath[];
  failed: number;
  skipped?: number;
  gateOpened?: boolean;
  ms: number;
}): string {
  const { units, byKind } = estimateUnits(result.warmed);
  const parts = (Object.keys(byKind) as WarmKind[])
    .filter((kind) => byKind[kind].pages > 0)
    .map((kind) => `${kind} ${byKind[kind].pages}/${byKind[kind].units}`);
  const extra = [
    result.skipped ? ` skipped=${result.skipped}` : "",
    result.gateOpened === false ? " gate=timeout" : "",
  ].join("");
  return `[warm] warmed=${result.warmed.length} failed=${result.failed}${extra} ms=${Math.round(result.ms)} units≈${units} (${parts.join(", ")})`;
}

/** WARM_PAGES: on unless set to "off" (any case, spaces ignored). */
export function isWarmingEnabled(value: string | undefined): boolean {
  return value?.trim().toLowerCase() !== "off";
}

/** What a finished warming stores in `sync_runs` (pages not warmed = failed + skipped). */
export function warmColumns(result: {
  warmed: WarmPath[];
  failed: number;
  skipped: number;
  ms: number;
}): { warmed: number; warmFailed: number; warmUnits: number; warmMs: number } {
  return {
    warmed: result.warmed.length,
    warmFailed: result.failed + result.skipped,
    warmUnits: estimateUnits(result.warmed).units,
    warmMs: Math.round(result.ms),
  };
}
