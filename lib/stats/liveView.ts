/**
 * What the site shows for a live game, and when the browser asks again.
 * Pure functions on the `/api/live` response, no fetch, DB or React.
 */
import { isLiveAt } from "./live";
import type { LivePhase, LiveState } from "./liveState";

/** One game in the `/api/live` response. */
export type LiveScore = LiveState & { gameCode: number };

/** The `/api/live` response body. */
export type LiveResponse = { games: LiveScore[] };

/** Phases with a score worth showing instead of the synced one. */
export function hasLiveScore(s: LiveScore | null | undefined): s is LiveScore & {
  score: [number, number];
} {
  return s != null && s.score != null && s.phase !== "pregame";
}

/** "Q1".."Q4", then "OT", "2OT"… */
export function periodLabel(period: number): string {
  if (period <= 4) return `Q${period}`;
  const ot = period - 4;
  return ot === 1 ? "OT" : `${ot}OT`;
}

/**
 * Labels for a live game: `short` for narrow places (game row, sticky bar),
 * `long` for the game header and the featured card. `running` = the game is
 * on (shown in red with the live dot), false once it ended.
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
      return s.phase === "final"
        ? { short, long: `Final${ot}`, running: false }
        : { short, long: `Full time${ot}`, running: false };
    }
    default:
      return { short: "LIVE", long: "In progress", running: true };
  }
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
