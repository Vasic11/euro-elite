/**
 * Shared classes of the wide tables (stats, standings): a sticky first column
 * that keeps the row readable while the numbers scroll sideways on a phone.
 * The sticky cell needs its own background, or the scrolled numbers show
 * through it; rows with a hover or highlight set it to match.
 */
export const STICKY_CELL = "sticky left-0 z-10 shadow-[inset_-1px_0_0_var(--color-line)]";

/** Right-aligned numbers that line up from row to row. */
export const NUM_CELL = "px-2 py-2.5 text-right whitespace-nowrap tabular-nums";
