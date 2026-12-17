"use client";

import { useLive } from "./useLive";

/**
 * One calm line under the game header while a game is live by the browser's
 * clock (`useLive`): there is no live data yet, the result comes with the
 * sync after the game. Nothing is rendered otherwise.
 */
export function LiveNote({ date }: { date: string }) {
  if (!useLive({ played: false, date })) return null;
  return (
    <p className="rounded-lg bg-paper px-4 py-3 text-center text-sm text-ink-muted ring-1 ring-line">
      Live score isn&apos;t available yet. The final score appears about an hour after the
      game.
    </p>
  );
}
