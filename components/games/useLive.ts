"use client";

import { useClock } from "@/components/ui/useClock";
import { liveStatus } from "@/lib/stats/live";

/**
 * Whether a game is live by the browser's clock (`liveStatus`: started, not
 * played, under 3 h), with the score the last sync stored. Null on the server
 * and during hydration (`useClock()` without `renderedAt`), so a static page
 * never freezes "LIVE" into its HTML. Shared by game rows, the game header,
 * the sticky score bar and the live note.
 */
export function useLive(game: {
  played: boolean;
  date: string;
  homeScore?: number;
  awayScore?: number;
}): { score: [number, number] | null } | null {
  const now = useClock();
  if (now == null) return null;
  return liveStatus(
    { ...game, homeScore: game.homeScore ?? 0, awayScore: game.awayScore ?? 0 },
    now,
  );
}
