"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  type LiveBox,
  type LiveGameResponse,
  type LiveOffResponse,
  type LiveResponse,
  type LiveScore,
  POLL_ERROR_MS,
  POLL_NOT_LIVE_MS,
  nextPollDelay,
} from "@/lib/stats/liveView";

/**
 * One shared poll of `/api/live` for the whole page. Every component that
 * shows a game registers it (`useLiveScore`); the store asks the server only
 * while at least one registered game is live by the browser's clock and the
 * tab is visible (`nextPollDelay`: 30 s ± 3 s, 2 min once all ended, none once
 * all are final). One request serves every game on the page, and the server
 * answers from Vercel's CDN, so viewers never reach the EuroLeague API.
 *
 * The game page focuses its game (`useLiveBox`): the store then polls
 * `/api/live/game/<code>` instead, which also carries the live box score, so
 * that page still makes one request per cycle. A 404 there means the server
 * does not see the game live yet: no error, ask again in 60 s.
 *
 * An answer with `off` (LIVE_SCORES=off on the server) stops the store for
 * this page view: no more requests, no live scores.
 */

type Game = { gameCode: number; date: string; played: boolean };

/** How often a page with nothing to poll checks again (no request). */
const RECHECK_MS = 30_000;

/** Dev only: poll even when the clock says no game is live (`LIVE_FIXTURES`). */
const FORCE =
  process.env.NODE_ENV === "development" &&
  Boolean(process.env.NEXT_PUBLIC_LIVE_FIXTURES);

const registered = new Map<number, { game: Game; count: number }>();
let scores = new Map<number, LiveScore>();
let boxes = new Map<number, LiveBox>();
/** The game page's game, with a count of the components focusing it. */
let focus: { gameCode: number; count: number } | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
/** Earliest time of the next request. */
let nextAt = 0;
let fetching = false;
/** The server said live scores are off: nothing more for this page view. */
let off = false;

const visible = () => document.visibilityState === "visible";

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(tick, ms);
}

function plan(now: number): number | null {
  return nextPollDelay({
    games: [...registered.values()].map((r) => r.game),
    phases: new Map([...scores].map(([code, s]) => [code, s.phase])),
    now,
    visible: visible(),
    force: FORCE,
  });
}

async function tick() {
  timer = null;
  if (off || registered.size === 0 || !visible() || fetching) return;
  const now = Date.now();
  if (plan(now) === null) return schedule(RECHECK_MS);
  if (now < nextAt) return schedule(nextAt - now);

  fetching = true;
  let result: "ok" | "not-live" | "error" = "error";
  try {
    if (focus) {
      const code = focus.gameCode;
      const res = await fetch(`/api/live/game/${code}`);
      if (res.ok) {
        const body = (await res.json()) as LiveGameResponse | LiveOffResponse;
        if ("off" in body) off = true;
        else {
          scores = new Map([[code, body.game]]);
          boxes = body.box ? new Map([[code, body.box]]) : new Map();
        }
        result = "ok";
      } else if (res.status === 404) {
        scores = new Map();
        boxes = new Map();
        result = "not-live";
      }
    } else {
      const res = await fetch("/api/live");
      if (res.ok) {
        const body = (await res.json()) as LiveResponse;
        if (body.off) off = true;
        scores = new Map(body.games.map((g) => [g.gameCode, g]));
        result = "ok";
      }
    }
    if (result !== "error") listeners.forEach((notify) => notify());
  } catch {
    // Offline or the server failed: keep the last scores, try again later.
  } finally {
    fetching = false;
  }
  if (off) {
    scores = new Map();
    boxes = new Map();
    listeners.forEach((notify) => notify());
    return;
  }
  const after = Date.now();
  nextAt =
    after +
    (result === "ok"
      ? (plan(after) ?? RECHECK_MS)
      : result === "not-live"
        ? POLL_NOT_LIVE_MS
        : POLL_ERROR_MS);
  schedule(nextAt - after);
}

if (typeof document !== "undefined") {
  // Back on the tab: ask at once if the last answer is older than the interval.
  document.addEventListener("visibilitychange", () => {
    if (visible()) tick();
    else if (timer) clearTimeout(timer);
  });
}

function register(game: Game): () => void {
  const entry = registered.get(game.gameCode);
  if (entry) entry.count++;
  else registered.set(game.gameCode, { game, count: 1 });
  // On the next task, not now: every component of the page registers (and the
  // game page sets its focus) in this commit's effects before the first request.
  if (!timer) schedule(0);
  return () => {
    const current = registered.get(game.gameCode);
    if (current && --current.count === 0) registered.delete(game.gameCode);
    if (registered.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

function setFocus(gameCode: number): () => void {
  if (focus?.gameCode === gameCode) focus.count++;
  else focus = { gameCode, count: 1 };
  return () => {
    if (focus?.gameCode === gameCode && --focus.count === 0) focus = null;
  };
}

/** Whether a component on this page shows the game as not yet played. */
export function isRegistered(gameCode: number): boolean {
  return registered.has(gameCode);
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/**
 * The live state of one game from `/api/live`, or null: on the server, during
 * hydration (static pages never freeze a live score into their HTML), for a
 * played game, and until the first answer. Pass null when there is no game.
 */
export function useLiveScore(game: Game | null): LiveScore | null {
  const code = game && !game.played ? game.gameCode : null;
  const date = game?.date ?? "";
  useEffect(() => {
    if (code == null) return;
    return register({ gameCode: code, date, played: false });
  }, [code, date]);
  return useSyncExternalStore(
    subscribe,
    () => (code == null ? null : (scores.get(code) ?? null)),
    () => null,
  );
}

/**
 * The game page's live box score: registers the game like `useLiveScore` and
 * focuses it, so the store polls `/api/live/game/<code>` (state and box score
 * in one request) instead of `/api/live`. Null on the server, during
 * hydration, for a played game, and until the API has a box score.
 */
export function useLiveBox(game: Game | null): LiveBox | null {
  const code = game && !game.played ? game.gameCode : null;
  const date = game?.date ?? "";
  useEffect(() => {
    if (code == null) return;
    const unfocus = setFocus(code);
    const unregister = register({ gameCode: code, date, played: false });
    return () => {
      unfocus();
      unregister();
    };
  }, [code, date]);
  return useSyncExternalStore(
    subscribe,
    () => (code == null ? null : (boxes.get(code) ?? null)),
    () => null,
  );
}

/** Whether the server switched live scores off (false on the server and during hydration). */
export function useLiveOff(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => off,
    () => false,
  );
}

const noScores = new Map<number, LiveScore>();

/**
 * Every live state of the last answer, by game code (empty on the server and
 * during hydration). The map is replaced on each answer, never mutated.
 */
export function useLiveScores(): ReadonlyMap<number, LiveScore> {
  return useSyncExternalStore(
    subscribe,
    () => scores,
    () => noScores,
  );
}
