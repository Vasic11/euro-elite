"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  type LiveResponse,
  type LiveScore,
  POLL_ERROR_MS,
  nextPollDelay,
} from "@/lib/stats/liveView";

/**
 * One shared poll of `/api/live` for the whole page. Every component that
 * shows a game registers it (`useLiveScore`); the store asks the server only
 * while at least one registered game is live by the browser's clock and the
 * tab is visible (`nextPollDelay`: 30 s ± 3 s, 2 min once all ended, none once
 * all are final). One request serves every game on the page, and the server
 * answers from Vercel's CDN, so viewers never reach the EuroLeague API.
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
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
/** Earliest time of the next request. */
let nextAt = 0;
let fetching = false;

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
  if (registered.size === 0 || !visible() || fetching) return;
  const now = Date.now();
  if (plan(now) === null) return schedule(RECHECK_MS);
  if (now < nextAt) return schedule(nextAt - now);

  fetching = true;
  let ok = false;
  try {
    const res = await fetch("/api/live");
    if (res.ok) {
      const body = (await res.json()) as LiveResponse;
      scores = new Map(body.games.map((g) => [g.gameCode, g]));
      listeners.forEach((notify) => notify());
      ok = true;
    }
  } catch {
    // Offline or the server failed: keep the last scores, try again later.
  } finally {
    fetching = false;
  }
  const after = Date.now();
  nextAt = after + (ok ? (plan(after) ?? RECHECK_MS) : POLL_ERROR_MS);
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
  if (!timer) tick();
  return () => {
    const current = registered.get(game.gameCode);
    if (current && --current.count === 0) registered.delete(game.gameCode);
    if (registered.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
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
