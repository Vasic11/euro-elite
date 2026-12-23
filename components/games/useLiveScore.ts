"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  LIVE_SLOW_MS,
  type LiveAnswer,
  type LiveBox,
  type LiveGameResponse,
  type LiveOffResponse,
  type LiveResponse,
  type LiveScore,
  POLL_ERROR_MS,
  POLL_NOT_LIVE_MS,
  liveNowCount,
  newerSnapshot,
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
 * CDN copies differ in age, so an answer can be older than what is on screen:
 * `newerSnapshot` keeps the clock and the score from going back. A game that is
 * missing from an answer keeps its last score.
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
/** Since when a game's answers have been refused as older (`newerSnapshot`). */
const heldSince = new Map<number, number>();
/** Games being played now, by the last answer of /api/live. */
let liveNow = 0;
/**
 * The route the store asks: "all" or one game's code. `answer` belongs to it,
 * so a page of another game never takes this one's answer for its own.
 */
let scope: "all" | number | null = null;
let answer: LiveAnswer = "none";
let slowTimer: ReturnType<typeof setTimeout> | null = null;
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

function setAnswer(next: LiveAnswer) {
  answer = next;
  if (next !== "none" && slowTimer) {
    clearTimeout(slowTimer);
    slowTimer = null;
  }
}

/** A new route: no answer yet; without one in `LIVE_SLOW_MS` it is "slow". */
function startScope(next: "all" | number) {
  scope = next;
  nextAt = 0;
  setAnswer("none");
  if (slowTimer) clearTimeout(slowTimer);
  slowTimer = setTimeout(() => {
    slowTimer = null;
    if (answer !== "none") return;
    answer = "slow";
    listeners.forEach((notify) => notify());
  }, LIVE_SLOW_MS);
  listeners.forEach((notify) => notify());
}

/** Takes the states that are not older than the ones shown; true for each taken. */
function mergeScores(games: LiveScore[]): boolean[] {
  const merged = new Map(scores);
  const now = Date.now();
  const taken = games.map((next) => {
    const code = next.gameCode;
    const result = newerSnapshot(
      merged.get(code),
      next,
      heldSince.get(code) ?? null,
      now,
    );
    if (result.heldSince == null) heldSince.delete(code);
    else heldSince.set(code, result.heldSince);
    if (result.accept) merged.set(code, next);
    return result.accept;
  });
  scores = merged;
  return taken;
}

async function tick() {
  timer = null;
  if (off || registered.size === 0 || !visible() || fetching) return;
  const now = Date.now();
  if (plan(now) === null) {
    // Nothing left to ask about: "3 live now" must not outlive the last answer.
    if (liveNow > 0) {
      liveNow = 0;
      listeners.forEach((notify) => notify());
    }
    return schedule(RECHECK_MS);
  }
  const target = focus?.gameCode ?? "all";
  if (target !== scope) startScope(target);
  if (now < nextAt) return schedule(nextAt - now);

  fetching = true;
  let result: "ok" | "not-live" | "error" = "error";
  try {
    if (target !== "all") {
      const code = target;
      const res = await fetch(`/api/live/game/${code}`);
      if (res.ok) {
        const body = (await res.json()) as LiveGameResponse | LiveOffResponse;
        if ("off" in body) off = true;
        else {
          // The box score belongs to its state: both are taken or neither.
          const [taken] = mergeScores([body.game]);
          if (taken && body.box) boxes = new Map([[code, body.box]]);
        }
        result = "ok";
      } else if (res.status === 404) {
        result = "not-live";
      }
    } else {
      const res = await fetch("/api/live");
      if (res.ok) {
        const body = (await res.json()) as LiveResponse;
        if (body.off) off = true;
        mergeScores(body.games);
        liveNow = liveNowCount(body.games.map((g) => scores.get(g.gameCode) ?? g));
        result = "ok";
      }
    }
  } catch {
    // Offline or the server failed: keep the last scores, try again later.
  } finally {
    fetching = false;
  }
  // The page changed while this request ran: its answer is not the new page's.
  if (!off && target !== (focus?.gameCode ?? "all")) return schedule(0);
  // One failed request after a good answer changes nothing on screen.
  if (off) setAnswer("off");
  else if (result !== "error") setAnswer(result);
  else if (answer === "none") setAnswer("failed");
  listeners.forEach((notify) => notify());
  if (off) {
    scores = new Map();
    boxes = new Map();
    liveNow = 0;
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

/**
 * What the live route said about this game so far (`liveAvailability` turns it
 * into what to show); "none" on the server and during hydration.
 */
export function useLiveAnswer(gameCode: number | null): LiveAnswer {
  return useSyncExternalStore(
    subscribe,
    () => (off ? "off" : scope === "all" || scope === gameCode ? answer : "none"),
    () => "none",
  );
}

/** How many games of the league are being played now; 0 on the server. */
export function useLiveNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => liveNow,
    () => 0,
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
