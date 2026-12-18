"use client";

import { hasLiveScore } from "@/lib/stats/liveView";

import { useLive } from "./useLive";
import { useLiveScore } from "./useLiveScore";

/**
 * One calm line under the game header while a game is live by the browser's
 * clock (`useLive`) but `/api/live` has no score for it (not answered yet, or
 * the live API failed): the result then comes with the sync after the game.
 * Nothing is rendered otherwise.
 */
export function LiveNote({ gameCode, date }: { gameCode: number; date: string }) {
  const live = useLive({ played: false, date });
  const data = useLiveScore({ gameCode, date, played: false });
  if (!live || hasLiveScore(data)) return null;
  return (
    <p className="rounded-lg bg-paper px-4 py-3 text-center text-sm text-ink-muted ring-1 ring-line">
      Live score isn&apos;t available yet. The final score appears about an hour after the
      game.
    </p>
  );
}
