"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

/** Ticks twice a minute; the snapshot only changes when the minute does. */
function subscribe(onTick: () => void) {
  const id = setInterval(onTick, MINUTE / 2);
  return () => clearInterval(id);
}

const nowMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;
const unknown = () => null;

/**
 * The current minute (epoch ms) for time rules on static pages (ISR without
 * expiry): "starts in 20 h", "it has started". On the server and during
 * hydration it is `renderedAt`, the minute the page was rendered, so the HTML
 * and the first client render agree; right after, the browser's clock takes
 * over and keeps ticking.
 */
export function useClock(renderedAt: number): number;
/**
 * Without `renderedAt` it is null on the server and during hydration (show
 * what needs no clock, e.g. the tip-off time), then the browser's minute.
 */
export function useClock(): number | null;
export function useClock(renderedAt?: number): number | null {
  return useSyncExternalStore(
    subscribe,
    nowMinute,
    renderedAt == null ? unknown : () => renderedAt,
  );
}
