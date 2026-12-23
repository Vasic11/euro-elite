/**
 * What the site shows for a live game, and when the browser asks again.
 * Pure functions on the `/api/live` response, no fetch, DB or React.
 */
import { ordinal } from "@/lib/euroleague/format";
import type { LiveBoxscoreDto, LiveHeaderDto } from "@/lib/euroleague/schemas";

import { isLiveAt } from "./live";
import {
  type LiveBoxPlayer,
  type LivePhase,
  type LiveState,
  liveBoxPlayers,
  liveState,
  mergeLiveScore,
} from "./liveState";

/** One game in the `/api/live` response. */
export type LiveScore = LiveState & { gameCode: number };

/**
 * The `/api/live` response body. `off`: live scores are switched off
 * (`LIVE_SCORES=off`), the browser stops asking for this page view.
 */
export type LiveResponse = { games: LiveScore[]; off?: true };

/** `/api/live/game/[code]` while live scores are switched off. */
export type LiveOffResponse = { off: true };

/** The live box score of one game: every player, home team first, DNP included. */
export type LiveBox = { players: LiveBoxPlayer[] };

/**
 * The `/api/live/game/[code]` response body: the game's state (score raised to
 * the box score's totals, `mergeLiveScore`) and its box score; null before the
 * API has one (empty body) or when it failed with no earlier answer.
 */
export type LiveGameResponse = { game: LiveScore; box: LiveBox | null };

/** Header and Boxscore of one game (null = empty body) → the game route's body. */
export function liveGameBody(
  gameCode: number,
  header: LiveHeaderDto | null,
  box: LiveBoxscoreDto | null,
): LiveGameResponse {
  return {
    game: { gameCode, ...mergeLiveScore(liveState(header), box) },
    box: box ? { players: liveBoxPlayers(box) } : null,
  };
}

/** Phases with a score worth showing instead of the synced one. */
export function hasLiveScore(s: LiveScore | null | undefined): s is LiveScore & {
  score: [number, number];
} {
  return s != null && s.score != null && s.phase !== "pregame";
}

/**
 * "1st".."4th", then "OT", "2OT"…: a live state next to a clock. Not "Q1":
 * in the display font it reads as "01". The points-by-quarter table keeps
 * "Q1".."Q4" (`periodHeaders`).
 */
export function periodLabel(period: number): string {
  if (period <= 4) return ordinal(period);
  const ot = period - 4;
  return ot === 1 ? "OT" : `${ot}OT`;
}

/**
 * Labels for a live game: `short` for narrow places (game row, sticky bar),
 * `long` for the game header and the featured card. `running` = the game is
 * on (shown in red with the live dot), false once it ended. Ended and final
 * read the same ("Final"), so the page does not change words when the API
 * confirms the end a few minutes after the buzzer.
 */
export function liveLabel(s: Pick<LiveState, "phase" | "period" | "clock">): {
  short: string;
  long: string;
  running: boolean;
} {
  const period = s.period == null ? null : periodLabel(s.period);
  switch (s.phase) {
    case "live":
      if (!period) return { short: "LIVE", long: "In progress", running: true };
      return s.clock
        ? { short: `${period} ${s.clock}`, long: `${period} · ${s.clock}`, running: true }
        : { short: period, long: period, running: true };
    case "break":
      return period
        ? { short: `End ${period}`, long: `End of ${period}`, running: true }
        : { short: "Break", long: "Break", running: true };
    case "halftime":
      return { short: "HT", long: "Halftime", running: true };
    case "ended":
    case "final": {
      const ot = s.period != null && s.period > 4 ? ` · ${periodLabel(s.period)}` : "";
      const short = ot ? periodLabel(s.period!) : "FT";
      return { short, long: `Final${ot}`, running: false };
    }
    default:
      return { short: "LIVE", long: "In progress", running: true };
  }
}

/**
 * The state line under the score on the home page's featured card:
 * "4th · 03:06" while a period is on, "End 1st" in a break, "Halftime", and
 * "Final" (· OT) once the game ended, confirmed or not. `running` as in
 * `liveLabel`.
 */
export function featuredLiveLine(s: Pick<LiveState, "phase" | "period" | "clock">): {
  text: string;
  running: boolean;
} {
  const label = liveLabel(s);
  return s.phase === "break"
    ? { text: label.short, running: true }
    : { text: label.long, running: label.running };
}

/**
 * What the browser knows from the live route about a game it has no score for:
 * nothing yet, no answer for `LIVE_SLOW_MS`, a failed request, an answer
 * (the game may be missing from it), a 404 (the server does not see the game
 * live), or live scores switched off.
 */
export type LiveAnswer = "none" | "slow" | "failed" | "ok" | "not-live" | "off";

/** Without an answer this long after the first request, stop showing a skeleton. */
export const LIVE_SLOW_MS = 10_000;
/**
 * The database and the CDN may see a game live a little after the browser's
 * clock does (memo 60 s, cached 404 30–45 s): this long after tip-off a missing
 * game is about to start, not unavailable.
 */
export const LIVE_STARTING_MS = 3 * 60_000;

/**
 * What to show for a game that is live by the browser's clock: its score, a
 * skeleton (`loading`), the tip-off as before the game (`starting`: the API
 * says it has not begun), or that the live score is `unavailable`.
 * `sinceTip` = ms since the scheduled tip-off.
 */
export function liveAvailability(
  score: LiveScore | null,
  answer: LiveAnswer,
  sinceTip: number,
): "score" | "loading" | "starting" | "unavailable" {
  if (hasLiveScore(score)) return "score";
  if (answer === "none") return "loading";
  if (answer === "slow" || answer === "failed" || answer === "off") return "unavailable";
  if (score?.phase === "pregame" || sinceTip < LIVE_STARTING_MS) return "starting";
  return "unavailable";
}

/** Games being played right now: breaks count, before tip-off and after the end do not. */
export function liveNowCount(scores: Iterable<LiveScore>): number {
  return [...scores].filter((s) => hasLiveScore(s) && liveLabel(s).running).length;
}

/**
 * How far the game is, as a number that only grows: period, then time played in
 * it, then the break after it, then the end. Null when the phase does not say.
 */
function progressOf(s: LiveScore): number | null {
  if (s.phase === "final") return Infinity;
  if (s.period == null) return null;
  const period = s.period * 10_000;
  switch (s.phase) {
    case "live": {
      // No clock = the period is about to start.
      if (!s.clock) return period;
      const [minutes, seconds] = s.clock.split(":").map(Number);
      return period + 1 + 600 - (minutes * 60 + seconds);
    }
    case "break":
    case "halftime":
      return period + 5_000;
    case "ended":
      return period + 6_000;
    default:
      return null;
  }
}

/** An older-looking answer is accepted once the server insists on it this long. */
export const HOLD_OLDER_MS = 60_000;

/**
 * Whether the browser takes `next` over the state it shows. CDN copies differ
 * in age, so an answer can be older than the previous one: an earlier moment
 * of the game or fewer points is refused. Referees do take a basket back or put
 * time on the clock, so after `HOLD_OLDER_MS` of such answers the server is
 * right (its copies are never that old). `heldSince` = when the current run
 * of refused answers began, null when there is none; pass back what is returned.
 */
export function newerSnapshot(
  prev: LiveScore | null | undefined,
  next: LiveScore,
  heldSince: number | null,
  now: number,
): { accept: boolean; heldSince: number | null } {
  const take = { accept: true, heldSince: null };
  if (!hasLiveScore(prev)) return take;
  // Never from a score back to "before the game".
  if (!hasLiveScore(next)) return { accept: false, heldSince };
  const [before, after] = [progressOf(prev), progressOf(next)];
  const older =
    (before != null && after != null && after < before) ||
    next.score[0] + next.score[1] < prev.score[0] + prev.score[1];
  if (!older) return take;
  if (heldSince != null && now - heldSince >= HOLD_OLDER_MS) return take;
  return { accept: false, heldSince: heldSince ?? now };
}

/**
 * When the page asks the server again (`router.refresh()`) after a game it
 * shows turned `final`, in ms after that moment: the database marks it played
 * about 10 min after the buzzer, plus up to 15 min until the next evening
 * sync, so a few spaced tries, then none.
 */
export const FINAL_REFRESH_AT_MS = [2, 6, 12, 20].map((min) => min * 60_000);

/**
 * Milliseconds until the next refresh, or null once every try is used.
 * `finalSince` = when the page first saw the game final, `attempts` = tries so far.
 */
export function finalRefreshDelay(
  finalSince: number,
  attempts: number,
  now: number,
): number | null {
  const at = FINAL_REFRESH_AT_MS[attempts];
  return at == null ? null : Math.max(0, finalSince + at - now);
}

/**
 * The games of `scores` worth a refresh: confirmed final (`ended` is only
 * Header's buzzer; the database will not have the result yet) and still shown
 * as unplayed on this page (`isShown`), sorted, so the list is a stable key.
 */
export function finalGameCodes(
  scores: Iterable<LiveScore>,
  isShown: (gameCode: number) => boolean,
): number[] {
  return [...scores]
    .filter((s) => s.phase === "final" && isShown(s.gameCode))
    .map((s) => s.gameCode)
    .toSorted((a, b) => a - b);
}

/**
 * Points per period for the live `Periods` table: the regulation quarters
 * played so far, plus one column with everything scored after Q4 (overtime,
 * whose own partials the live Header does not split).
 */
export function livePartials(s: LiveScore): { home: number[]; away: number[] } | null {
  if (!hasLiveScore(s) || s.quarters.length === 0) return null;
  const home = s.quarters.map(([h]) => h);
  const away = s.quarters.map(([, a]) => a);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  if (s.quarters.length === 4 && (s.period ?? 0) > 4) {
    home.push(s.score[0] - sum(home));
    away.push(s.score[1] - sum(away));
  }
  return { home, away };
}

export const POLL_MS = 30_000;
export const POLL_JITTER_MS = 3_000;
/** Once every live game on the page has ended: until `Live` turns false. */
export const POLL_ENDED_MS = 120_000;
/** After a failed request. */
export const POLL_ERROR_MS = 60_000;
/** The game route answered 404: the server does not see the game live yet. */
export const POLL_NOT_LIVE_MS = 60_000;

/**
 * Milliseconds until the next `/api/live` request, or null for none: the tab
 * is hidden, no game on the page is live by the browser's clock (`isLiveAt`;
 * `force` skips that check, for dev fixtures), or every live game is final.
 * 30 s ± 3 s while a game is on, 2 min once all of them ended.
 * `random` is `Math.random`, passed in so the rule is testable.
 */
export function nextPollDelay(input: {
  games: { gameCode: number; date: string; played: boolean }[];
  phases: Map<number, LivePhase>;
  now: number;
  visible: boolean;
  force?: boolean;
  random?: () => number;
}): number | null {
  const { games, phases, now, visible, force = false, random = Math.random } = input;
  if (!visible) return null;
  const live = games.filter((g) => !g.played && (force || isLiveAt(g, now)));
  if (live.length === 0) return null;
  const states = live.map((g) => phases.get(g.gameCode));
  if (states.every((p) => p === "final")) return null;
  if (states.every((p) => p === "final" || p === "ended")) return POLL_ENDED_MS;
  return POLL_MS + Math.round((random() * 2 - 1) * POLL_JITTER_MS);
}
