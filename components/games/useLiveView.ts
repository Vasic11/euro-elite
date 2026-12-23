"use client";

import { useClock } from "@/components/ui/useClock";
import { liveStatus } from "@/lib/stats/live";
import { type LiveScore, hasLiveScore, liveAvailability } from "@/lib/stats/liveView";

import { useLiveAnswer, useLiveScore } from "./useLiveScore";

export type LiveView =
  /** Not live (or about to start): what the page shows before the game. */
  | { kind: "scheduled" }
  | { kind: "score"; data: LiveScore & { score: [number, number] } }
  /**
   * Live by the browser's clock without a live score: the first answer is on
   * its way, or there is none. `synced` = the score the last sync stored.
   */
  | { kind: "loading" | "unavailable"; synced: [number, number] | null };

const SCHEDULED: LiveView = { kind: "scheduled" };

/**
 * What to show for a game not yet played, the one rule for the game header,
 * the sticky bar and the game rows (`liveAvailability`). "Scheduled" on the
 * server and during hydration, so a static page never freezes a live state.
 * Pass null for a played game.
 */
export function useLiveView(
  game: { gameCode: number; date: string; homeScore?: number; awayScore?: number } | null,
): LiveView {
  const now = useClock();
  const data = useLiveScore(game && { ...game, played: false });
  const answer = useLiveAnswer(game?.gameCode ?? null);
  // Before the clock: dev fixtures give a score to games of any day.
  if (hasLiveScore(data)) return { kind: "score", data };
  if (!game || now == null) return SCHEDULED;
  const { date, homeScore = 0, awayScore = 0 } = game;
  const live = liveStatus({ played: false, date, homeScore, awayScore }, now);
  if (!live) return SCHEDULED;
  const state = liveAvailability(data, answer, now - Date.parse(date));
  return state === "loading" || state === "unavailable"
    ? { kind: state, synced: live.score }
    : SCHEDULED;
}
