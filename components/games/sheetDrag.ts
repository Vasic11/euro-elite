/**
 * The math of dragging the phone bottom sheet (player panel) down to close
 * it. Pure, tested in sheetDrag.test.ts; the pointer handling is in
 * `useSheetDrag`.
 */

/** Pulled down more than this share of its height: the sheet closes. */
export const DISMISS_SHARE = 0.25;

/** Released faster than this (px/ms, downward): the sheet closes. */
export const DISMISS_VELOCITY = 0.5;

/** Movement before a press on the header counts as a drag (and not a tap). */
export const DRAG_SLOP_PX = 6;

/** Upward pulls move the sheet only a little and never more than this. */
const MAX_UP_PX = 16;

/**
 * Where the sheet sits for a finger `dy` px below where it started: down
 * one to one, up heavily damped and capped, so it never lifts off the bottom.
 */
export function sheetOffset(dy: number): number {
  return dy >= 0 ? dy : Math.max(dy * 0.2, -MAX_UP_PX);
}

/** Close on release when pulled far enough or flicked down fast enough. */
export function shouldDismiss(offset: number, height: number, velocity: number): boolean {
  if (offset <= 0) return false;
  return offset > height * DISMISS_SHARE || velocity > DISMISS_VELOCITY;
}

/** How visible the dimmed backdrop is: 1 at rest, fading as the sheet goes down. */
export function backdropOpacity(offset: number, height: number): number {
  if (offset <= 0 || height <= 0) return 1;
  return Math.max(0, 1 - offset / height);
}
