import "server-only";

import type { z } from "zod";

import {
  EuroleagueApiError,
  type LiveEndpoint,
  euroleagueLiveFetch,
} from "@/lib/euroleague/client";
import { liveBoxscoreSchema, liveHeaderSchema } from "@/lib/euroleague/schemas";
import { liveState } from "@/lib/stats/liveState";
import {
  type LiveGameResponse,
  type LiveOffResponse,
  type LiveResponse,
  type LiveScore,
  liveGameBody,
} from "@/lib/stats/liveView";

import { devFixtureGame, devFixtureScores } from "./devFixtures";
import { type LiveGames, getLiveGames } from "./liveGames";

/*
 * Cache-Control of `/api/live` and `/api/live/game/[code]`. Vercel's CDN keeps
 * the answer for `s-maxage` (browsers get max-age=0), so however many people
 * watch, the function runs at most about twice a minute per CDN region and the
 * EuroLeague API sees only those calls. The API itself refreshes about every 30 s.
 * `stale-while-revalidate` is short: the oldest copy the CDN may serve is 45 s,
 * after that one visitor waits for a fresh answer. It does not add calls:
 * those are bounded by `s-maxage`.
 */
export const CACHE_LIVE = "public, max-age=0, s-maxage=30, stale-while-revalidate=15";
/** No game live, the next one tips off within 2 h. */
export const CACHE_IDLE = "public, max-age=0, s-maxage=300";
/**
 * No game live and none within 2 h: 30 min, so a bot polling all day wakes
 * the database at most twice an hour per region. It expires before a game
 * more than 2 h away gets within 1.5 h of tip-off, so nothing live is hidden.
 */
export const CACHE_IDLE_LONG = "public, max-age=0, s-maxage=1800";
/** The database or the API failed: the last good scores, kept longer. */
export const CACHE_ERROR = "public, max-age=0, s-maxage=120";

/**
 * LIVE_SCORES: on unless set to "off" (any case, spaces ignored), like
 * WARM_PAGES. Off, both routes answer without the database or the API and
 * the browser stops asking (takes effect after a Redeploy on Vercel).
 */
export function isLiveEnabled(value: string | undefined): boolean {
  return (value ?? "").trim().toLowerCase() !== "off";
}

/** No game live: how long the CDN keeps that answer (`soon` = this game starts within 10 min). */
function idleCache(live: LiveGames, soon: boolean): string {
  if (soon) return CACHE_LIVE;
  return live.startsWithin2h ? CACHE_IDLE : CACHE_IDLE_LONG;
}

/** One upstream answer is reused this long by this instance (Fluid compute shares it). */
const MEMO_MS = 15_000;
/** After a 429, no API call for at least this long (or the `Retry-After`). */
const BACKOFF_MS = 120_000;

type Key = `${LiveEndpoint}:${number}`;
/** In-flight or recent answers per endpoint and game (Header shared by both routes). */
const memo = new Map<Key, { at: number; value: Promise<unknown> }>();
/** The last answer that came back, per endpoint and game: served while the API fails. */
const lastGood = new Map<Key, unknown>();
/** One pause for every endpoint: they are all behind the same Cloudflare. */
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

/**
 * One live endpoint for one game, through the memo and the 429 pause.
 * Upstream is `no-store` (euroleagueLiveFetch): no Data Cache write per call.
 * Resolves to null for the empty body sent before tip-off.
 */
async function upstream<TSchema extends z.ZodType>(
  endpoint: LiveEndpoint,
  gameCode: number,
  schema: TSchema,
  now: number,
): Promise<z.infer<TSchema> | null> {
  const key: Key = `${endpoint}:${gameCode}`;
  const cached = memo.get(key);
  if (cached && now - cached.at < MEMO_MS) {
    return cached.value as Promise<z.infer<TSchema> | null>;
  }
  if (now < blockedUntil) throw new Error("Live API paused after a 429");
  const value = euroleagueLiveFetch(endpoint, gameCode, schema);
  memo.set(key, { at: now, value });
  try {
    const result = await value;
    lastGood.set(key, result);
    return result;
  } catch (error) {
    memo.delete(key);
    if (error instanceof EuroleagueApiError && error.status === 429) {
      blockedUntil = now + Math.max(BACKOFF_MS, retryAfterMs(error.retryAfter, now) ?? 0);
    }
    throw error;
  }
}

/**
 * Like `upstream`, but a failure gives the last good answer (`undefined` when
 * there is none) and is logged; `failed` tells the caller to cache briefly.
 */
async function upstreamOrLast<TSchema extends z.ZodType>(
  endpoint: LiveEndpoint,
  gameCode: number,
  schema: TSchema,
  now: number,
): Promise<{ value: z.infer<TSchema> | null | undefined; failed: boolean }> {
  try {
    return { value: await upstream(endpoint, gameCode, schema, now), failed: false };
  } catch (error) {
    console.error(`[live] ${endpoint} ${gameCode} failed`, error);
    const key: Key = `${endpoint}:${gameCode}`;
    return {
      value: lastGood.get(key) as z.infer<TSchema> | null | undefined,
      failed: true,
    };
  }
}

/**
 * The body and Cache-Control of `/api/live`: every game live now (by the
 * database and the server's clock), each with its state from Header.
 */
export async function getLiveResponse(
  now = Date.now(),
): Promise<{ body: LiveResponse; cacheControl: string }> {
  if (!isLiveEnabled(process.env.LIVE_SCORES)) {
    return { body: { games: [], off: true }, cacheControl: CACHE_IDLE_LONG };
  }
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
      cacheControl: idleCache(live, live.startsSoon),
    };
  }

  const answers = await Promise.all(
    live.live.map(({ gameCode }) =>
      upstreamOrLast("Header", gameCode, liveHeaderSchema, now),
    ),
  );
  const games: LiveScore[] = [];
  answers.forEach(({ value }, i) => {
    if (value !== undefined) {
      games.push({ gameCode: live.live[i].gameCode, ...liveState(value) });
    }
  });
  return {
    body: { games },
    cacheControl: answers.some((a) => a.failed) ? CACHE_ERROR : CACHE_LIVE,
  };
}

export type LiveGameResult =
  | { status: 200; body: LiveGameResponse | LiveOffResponse; cacheControl: string }
  | { status: 404 | 503; body: null; cacheControl: string };

/**
 * `/api/live/game/[code]`: one game's state and live box score. The code is
 * checked against the database's live games first, so a made-up or not-live
 * code never reaches the EuroLeague API: 404, cached like an empty `/api/live`
 * (30 s when that game tips off within 10 min, so a cached 404 never hides its
 * first minutes; 5 min within 2 h of any tip-off; else 30 min).
 */
export async function getLiveGameResponse(
  code: string,
  now = Date.now(),
): Promise<LiveGameResult> {
  if (!isLiveEnabled(process.env.LIVE_SCORES)) {
    return { status: 200, body: { off: true }, cacheControl: CACHE_IDLE_LONG };
  }
  const fixture = devFixtureGame(code);
  if (fixture !== undefined) {
    return fixture
      ? { status: 200, body: fixture, cacheControl: "no-store" }
      : { status: 404, body: null, cacheControl: "no-store" };
  }

  if (!/^\d{1,4}$/.test(code)) {
    return { status: 404, body: null, cacheControl: CACHE_IDLE_LONG };
  }
  const gameCode = Number(code);

  let live;
  try {
    live = await getLiveGames(now);
  } catch (error) {
    console.error("[live] games query failed", error);
    return { status: 404, body: null, cacheControl: CACHE_ERROR };
  }
  if (!live.live.some((g) => g.gameCode === gameCode)) {
    return {
      status: 404,
      body: null,
      cacheControl: idleCache(live, live.soon.includes(gameCode)),
    };
  }

  const [header, box] = await Promise.all([
    upstreamOrLast("Header", gameCode, liveHeaderSchema, now),
    upstreamOrLast("Boxscore", gameCode, liveBoxscoreSchema, now),
  ]);
  if (header.value === undefined) {
    return { status: 503, body: null, cacheControl: CACHE_ERROR };
  }
  return {
    status: 200,
    body: liveGameBody(gameCode, header.value, box.value ?? null),
    cacheControl: header.failed || box.failed ? CACHE_ERROR : CACHE_LIVE,
  };
}
