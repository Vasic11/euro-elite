import "server-only";

import { EuroleagueApiError, euroleagueLiveFetch } from "@/lib/euroleague/client";
import { liveHeaderSchema } from "@/lib/euroleague/schemas";
import { liveState } from "@/lib/stats/liveState";
import type { LiveResponse, LiveScore } from "@/lib/stats/liveView";

import { devFixtureScores } from "./devFixtures";
import { getLiveGames } from "./liveGames";

/*
 * Cache-Control of `/api/live`. Vercel's CDN keeps the answer for `s-maxage`
 * (browsers get max-age=0), so however many people watch, the function runs at
 * most about twice a minute per CDN region and the EuroLeague API sees only
 * those calls. The API itself refreshes Header about every 30 s.
 */
export const CACHE_LIVE = "public, max-age=0, s-maxage=30, stale-while-revalidate=30";
/** No game live and none about to start. */
export const CACHE_IDLE = "public, max-age=0, s-maxage=300";
/** The database or the API failed: the last good scores, kept longer. */
export const CACHE_ERROR = "public, max-age=0, s-maxage=120";

/** One Header is reused this long by this instance (Fluid compute shares it). */
const HEADER_MEMO_MS = 15_000;
/** After a 429, no API call for at least this long (or the `Retry-After`). */
const BACKOFF_MS = 120_000;

const headers = new Map<number, { at: number; score: Promise<LiveScore> }>();
/** The last score that came back, per game: served while the API fails. */
const lastGood = new Map<number, LiveScore>();
let blockedUntil = 0;

/** `Retry-After` (seconds or an HTTP date) in ms from `now`; null when absent. */
export function retryAfterMs(
  value: string | null | undefined,
  now: number,
): number | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (/^\d+$/.test(v)) return Number(v) * 1000;
  const at = Date.parse(v);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

async function scoreOf(gameCode: number, now: number): Promise<LiveScore> {
  const memo = headers.get(gameCode);
  if (memo && now - memo.at < HEADER_MEMO_MS) return memo.score;
  if (now < blockedUntil) throw new Error("Live API paused after a 429");
  // Upstream is `no-store` (euroleagueLiveFetch): no Data Cache write per call.
  const score = euroleagueLiveFetch("Header", gameCode, liveHeaderSchema).then(
    (header) => ({ gameCode, ...liveState(header) }),
  );
  headers.set(gameCode, { at: now, score });
  try {
    const value = await score;
    lastGood.set(gameCode, value);
    return value;
  } catch (error) {
    headers.delete(gameCode);
    if (error instanceof EuroleagueApiError && error.status === 429) {
      blockedUntil = now + Math.max(BACKOFF_MS, retryAfterMs(error.retryAfter, now) ?? 0);
    }
    throw error;
  }
}

/**
 * The body and Cache-Control of `/api/live`: every game live now (by the
 * database and the server's clock), each with its state from Header.
 */
export async function getLiveResponse(
  now = Date.now(),
): Promise<{ body: LiveResponse; cacheControl: string }> {
  const fixtures = devFixtureScores();
  if (fixtures) return { body: { games: fixtures }, cacheControl: "no-store" };

  let live;
  try {
    live = await getLiveGames(now);
  } catch (error) {
    console.error("[live] games query failed", error);
    return { body: { games: [] }, cacheControl: CACHE_ERROR };
  }
  if (live.live.length === 0) {
    return {
      body: { games: [] },
      cacheControl: live.startsSoon ? CACHE_LIVE : CACHE_IDLE,
    };
  }

  let failed = false;
  const scores = await Promise.all(
    live.live.map(({ gameCode }) =>
      scoreOf(gameCode, now).catch((error: unknown) => {
        failed = true;
        console.error(`[live] Header ${gameCode} failed`, error);
        return lastGood.get(gameCode) ?? null;
      }),
    ),
  );
  return {
    body: { games: scores.filter((s): s is LiveScore => s !== null) },
    cacheControl: failed ? CACHE_ERROR : CACHE_LIVE,
  };
}
