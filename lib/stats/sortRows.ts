/**
 * Sorting for the stat tables (players, teams). Pure, so the order a click on
 * a column header gives is tested without a browser.
 */
export type SortDir = "asc" | "desc";

export type SortState = { key: string; dir: SortDir };

/**
 * Sorted copy of `items` by `value`. A missing value (no games, no attempts)
 * always goes to the bottom, whichever way the column is sorted; equal values
 * keep the order of `tieBreak` (e.g. by name or by table place).
 */
export function sortRows<T>(
  items: readonly T[],
  value: (item: T) => number | null,
  dir: SortDir,
  tieBreak: (a: T, b: T) => number = () => 0,
): T[] {
  return items.toSorted((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (va == null || vb == null) {
      if (va == null && vb == null) return tieBreak(a, b);
      return va == null ? 1 : -1;
    }
    const diff = dir === "desc" ? vb - va : va - vb;
    return diff || tieBreak(a, b);
  });
}

/**
 * The next sort after a click on a column header: the same column flips its
 * direction, a new column starts with its best value on top (descending, or
 * ascending when fewer is better: turnovers, points allowed).
 */
export function nextSort(
  current: SortState,
  key: string,
  lowerIsBetter = false,
): SortState {
  if (current.key === key) {
    return { key, dir: current.dir === "desc" ? "asc" : "desc" };
  }
  return { key, dir: lowerIsBetter ? "asc" : "desc" };
}
