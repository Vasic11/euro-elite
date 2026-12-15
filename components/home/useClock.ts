"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

/** Ticks twice a minute; the snapshot only changes when the minute does. */
function subscribe(onTick: () => void) {
  const id = setInterval(onTick, MINUTE / 2);
  return () => clearInterval(id);
}

const nowMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * The current minute (epoch ms) for the home page's time rules. On the server
 * and during hydration it is `renderedAt`, the minute the page was rendered,
 * so the HTML and the first client render agree; right after, the browser's
 * clock takes over and keeps ticking. The page is static (ISR without expiry),
 * so this is what makes "starts in 20 h" and "it has started" change on time.
 */
export function useClock(renderedAt: number): number {
  return useSyncExternalStore(subscribe, nowMinute, () => renderedAt);
}
