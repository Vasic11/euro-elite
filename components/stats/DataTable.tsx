"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

import { STICKY_CELL } from "@/components/ui/tableStyles";
import type { SortState } from "@/lib/stats/sortRows";
import { sortKeyOf, type TableColumn } from "@/lib/stats/tableColumns";

type Lead<T> = {
  header: ReactNode;
  /** The row header: rank, name, club. `index` is the place in the sorted list. */
  cell: (item: T, index: number) => ReactNode;
};

/** Consecutive columns of the same group, or a single column without one. */
type Segment<T> = { group?: string; columns: TableColumn<T>[] };

function segmentsOf<T>(columns: TableColumn<T>[]): Segment<T>[] {
  const segments: Segment<T>[] = [];
  for (const column of columns) {
    const last = segments.at(-1);
    if (column.group && last?.group === column.group) last.columns.push(column);
    else segments.push({ group: column.group, columns: [column] });
  }
  return segments;
}

/** Column widths of the fixed phone tables (`TableColumn.size`). */
const WIDTH = {
  xs: "w-7",
  s: "w-8",
  n: "w-10",
  m: "w-11",
  l: "w-[3.75rem]",
} as const;

/**
 * PIR in the wide table: stuck to the right edge, so it stays in view when
 * the table has to scroll (a 1024 px screen, "All" on a phone). When every
 * column fits it is simply the last one.
 */
const STICKY_RIGHT = "sticky right-0 z-10 shadow-[inset_1px_0_0_var(--color-line)]";

/**
 * The sortable stat table of Players and Teams.
 *
 * - `layout="scroll"`: every column, grouped headers (2FG, REB, ...), the
 *   first column sticks while the numbers scroll sideways inside the card
 *   (desktop, and "All" on a phone inside `ScrollShadow`). Tight cells
 *   (13 px, 5 px each side) so every column fits a 1280 px screen next to
 *   the Stats menu; PIR sticks to the right when it does not.
 * - `layout="fit"`: a phone group (Basic, Shooting, ...) in a fixed-width
 *   table: nothing scrolls, the first column takes what is left and cuts the
 *   name before a number gets squeezed.
 *
 * Headers are buttons: a click sorts by the column (`onSort`), again flips
 * the direction; the sorted one carries `aria-sort` and an arrow. With
 * `rowHref` the whole row opens the page: the name inside the first cell is
 * the real link (keyboard, new tab), a click elsewhere in the row follows it.
 * A stretched link cannot be used here: the sticky first cell would be its
 * containing block and the overlay would cover only that cell.
 */
export function DataTable<T>({
  caption,
  items,
  getKey,
  lead,
  columns,
  layout,
  sort,
  onSort,
  rowHref,
}: {
  caption: string;
  items: T[];
  getKey: (item: T) => string;
  lead: Lead<T>;
  columns: TableColumn<T>[];
  layout: "scroll" | "fit";
  sort: SortState;
  onSort: (key: string, lowerIsBetter?: boolean) => void;
  rowHref?: (item: T) => string;
}) {
  const router = useRouter();
  const fit = layout === "fit";
  const segments = fit
    ? columns.map((c) => ({ columns: [c] }) as Segment<T>)
    : segmentsOf(columns);
  const grouped = segments.some((s) => s.group);
  // A group starts and ends with a thin line, so the eye can follow it down.
  const groupStart = new Set(
    segments.filter((s) => s.group).map((s) => s.columns[0].key),
  );
  const afterGroup = new Set(
    segments
      .map((s, i) => (segments[i - 1]?.group ? s.columns[0].key : null))
      .filter((k): k is string => k != null),
  );
  const edge = (key: string) =>
    groupStart.has(key) || afterGroup.has(key) ? "border-l border-line" : "";

  const leadCell = fit
    ? "bg-paper group-hover/row:bg-canvas"
    : `${STICKY_CELL} bg-paper group-hover/row:bg-canvas group-focus-within/row:bg-canvas`;
  const shooting = fit && columns.some((c) => c.sub);

  const header = (c: TableColumn<T>, rowSpan?: number) => {
    const key = sortKeyOf(c);
    const active = sort.key === key;
    return (
      <th
        key={c.key}
        scope="col"
        rowSpan={rowSpan}
        aria-sort={
          active ? (sort.dir === "desc" ? "descending" : "ascending") : undefined
        }
        className={`border-b border-line text-right align-bottom ${
          fit ? "px-0.5 py-1.5" : `px-[5px] py-1.5 ${edge(c.key)}`
        } ${c.tone === "pir" ? `bg-accent-soft text-ink ${fit ? "" : STICKY_RIGHT}` : ""}`}
      >
        <button
          type="button"
          title={c.title}
          onClick={() => onSort(key, c.lowerIsBetter)}
          className={`relative inline-flex items-center justify-end rounded py-1 whitespace-nowrap outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent ${
            active ? "text-accent-ink" : ""
          }`}
        >
          {/* The arrow hangs to the left of the label: sorting never widens a column */}
          {active && <SortArrow dir={sort.dir} className="absolute right-full mr-0.5" />}
          <span>{c.header}</span>
          <span className="sr-only">, {c.title}</span>
        </button>
      </th>
    );
  };

  function onRowClick(e: MouseEvent, item: T) {
    if (!rowHref) return;
    // A link or button inside the row does its own thing; so does selecting text.
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    if (e.metaKey || e.ctrlKey) {
      window.open(rowHref(item), "_blank", "noopener");
      return;
    }
    router.push(rowHref(item));
  }

  return (
    <div className={fit ? "" : "overflow-x-auto overscroll-x-contain"}>
      <table
        className={`border-separate border-spacing-0 ${
          fit ? "w-full table-fixed text-[13px]" : "w-full min-w-max text-[13px]"
        }`}
      >
        <caption className="sr-only">{caption}</caption>
        {fit && (
          <colgroup>
            <col />
            {columns.map((c) => (
              <col key={c.key} className={WIDTH[c.size ?? "s"]} />
            ))}
          </colgroup>
        )}
        <thead className="font-display text-[13px] font-semibold text-ink-muted">
          <tr>
            <th
              scope="col"
              rowSpan={grouped ? 2 : undefined}
              className={`${leadCell} border-b border-line py-2 text-left align-bottom ${
                fit ? "pl-1" : "px-2"
              }`}
            >
              {lead.header}
            </th>
            {segments.map((s) =>
              s.group ? (
                <th
                  key={s.columns[0].key}
                  scope="colgroup"
                  colSpan={s.columns.length}
                  className="border-l border-line px-[5px] pt-2 text-center text-ink"
                >
                  <span className="block border-b-2 border-accent pb-1">{s.group}</span>
                </th>
              ) : (
                header(s.columns[0], grouped ? 2 : undefined)
              ),
            )}
          </tr>
          {grouped && <tr>{columns.filter((c) => c.group).map((c) => header(c))}</tr>}
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={getKey(item)}
              onClick={rowHref ? (e) => onRowClick(e, item) : undefined}
              className={`group/row hover:bg-canvas ${rowHref ? "cursor-pointer" : ""}`}
            >
              <th
                scope="row"
                className={`${leadCell} border-b border-line py-2 text-left font-normal ${
                  fit ? "pl-1" : "px-2"
                }`}
              >
                {lead.cell(item, index)}
              </th>
              {columns.map((c) => {
                const sub = fit ? c.sub?.(item) : undefined;
                const sorted = sort.key === sortKeyOf(c);
                return (
                  <td
                    key={c.key}
                    className={`border-b border-line ${
                      fit
                        ? `px-1 text-right whitespace-nowrap tabular-nums ${shooting ? "py-1.5" : "py-2"}`
                        : `px-[5px] py-2 text-right whitespace-nowrap tabular-nums ${edge(c.key)}`
                    } ${
                      c.tone === "pir"
                        ? `bg-accent-soft font-display text-[15px] font-bold ${fit ? "" : STICKY_RIGHT}`
                        : c.tone === "muted"
                          ? "text-ink-muted"
                          : ""
                    } ${sorted && c.tone !== "pir" ? "font-semibold text-ink" : ""}`}
                  >
                    <span className="block">{c.text(item)}</span>
                    {sub && (
                      <span className="block text-[11px] leading-tight font-normal text-ink-muted">
                        {sub}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SortArrow({ dir, className = "" }: { dir: "asc" | "desc"; className?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      className={`size-2 shrink-0 fill-current ${className}`}
      aria-hidden
    >
      <path d={dir === "desc" ? "M4 7L.5 1h7z" : "M4 1l3.5 6h-7z"} />
    </svg>
  );
}
