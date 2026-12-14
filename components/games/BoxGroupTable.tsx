"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import type { StatRow } from "@/lib/stats/boxScore";
import {
  BOX_COLUMNS,
  BOX_GROUPS,
  type BoxColumnKey,
  type BoxGroupId,
  boxCell,
} from "@/lib/stats/gameView";

/**
 * The phone stat tables shared by the game's box score and the player's game
 * log: one group of columns at a time (Basic, Shooting, Boards, Other) in a
 * fixed-width table, or "All" (the desktop `StatTable` scrolling sideways
 * inside `ScrollShadow`).
 */
export type BoxView = BoxGroupId | "all";

export const BOX_VIEWS: { value: BoxView; label: string }[] = [
  ...BOX_GROUPS.map((g) => ({ value: g.id, label: g.label })),
  { value: "all", label: "All" },
];

const SHOOTING = new Set<BoxColumnKey>(["2fg", "3fg", "ft"]);

export type BoxGroupRow = {
  key: string;
  /** The first cell (a row header). */
  lead: ReactNode;
  /** The cell of the `extra` column, if the table has one. */
  extra?: ReactNode;
  row: StatRow;
};

export type BoxGroupSection = {
  key: string;
  /** A title row above the section (e.g. a month); none for a single list. */
  title?: ReactNode;
  rows: BoxGroupRow[];
};

/** One group of columns in a fixed-width table: nothing scrolls sideways. */
export function BoxGroupTable({
  caption,
  head,
  columns,
  sections,
  footer,
  linkedRows = false,
  headers,
  extra,
}: {
  caption: string;
  /** Header of the first column. */
  head: ReactNode;
  columns: BoxColumnKey[];
  sections: BoxGroupSection[];
  /** The bold last row (Team, Average). */
  footer?: {
    lead: ReactNode;
    /** Classes of its first cell, to line its label up with the names. */
    leadClassName?: string;
    row: StatRow;
    /** Columns shown as "—" (the sum of +/- means nothing for a team). */
    blank?: BoxColumnKey[];
  };
  /**
   * Every row is one link: its first cell holds a link with `STRETCHED_LINK`,
   * whose overlay covers the row.
   */
  linkedRows?: boolean;
  /** Own column headers instead of `BOX_COLUMNS` (e.g. "REB" for "TR"). */
  headers?: Partial<Record<BoxColumnKey, string>>;
  /**
   * A text column after the first one (the game log's Result). `className`
   * goes on its cells (e.g. "max-lg:hidden"), `colClassName` on its `<col>`.
   */
  extra?: { header: string; className?: string; colClassName?: string };
}) {
  const shooting = columns.some((c) => SHOOTING.has(c));
  // Fixed widths for the numbers (MIN 44 px, the rest 32 px, shooting two
  // lines of 60 px), so they never touch; the first column takes the rest
  // and its name is cut before a number column gets squeezed.
  const width = (key: BoxColumnKey) =>
    SHOOTING.has(key) ? "w-[3.75rem]" : key === "min" ? "w-11" : "w-8";

  return (
    <table className="-mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-0 text-[13px]">
      <caption className="sr-only">{caption}</caption>
      <colgroup>
        <col />
        {/* Hidden cells (`display: none`) do not make a column: the <col>
            must hide with them, or the next cells slide into its width. */}
        {extra && (
          <col className={`${extra.className ?? ""} ${extra.colClassName ?? ""}`} />
        )}
        {columns.map((c) => (
          <col key={c} className={width(c)} />
        ))}
      </colgroup>
      <thead className="font-display text-[13px] font-semibold text-ink-muted">
        <tr>
          <th scope="col" className="border-b border-line py-2 pl-1 text-left">
            {head}
          </th>
          {extra && (
            <th
              scope="col"
              className={`border-b border-line px-1 py-2 text-left ${extra.className ?? ""}`}
            >
              {extra.header}
            </th>
          )}
          {columns.map((c) => (
            <th
              key={c}
              scope="col"
              className={`border-b border-line px-1 py-2 text-right ${
                c === "pir" ? "bg-accent-soft text-ink" : ""
              }`}
            >
              <abbr title={BOX_COLUMNS[c].title} className="no-underline">
                {headers?.[c] ?? BOX_COLUMNS[c].header}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      {sections.map((section) => (
        <tbody key={section.key}>
          {section.title && (
            <tr>
              {/* A colspan makes columns even over hidden cells: the title spans
                  only the shown ones, the extra column gets its own cell. */}
              <th
                scope="colgroup"
                colSpan={columns.length + 1}
                className="border-b border-line bg-canvas px-1 pt-3 pb-1.5 text-left font-display text-sm font-bold tracking-wide text-ink-muted uppercase"
              >
                {section.title}
              </th>
              {extra && (
                <td
                  className={`border-b border-line bg-canvas ${extra.className ?? ""}`}
                  aria-hidden
                />
              )}
            </tr>
          )}
          {section.rows.map((r) => (
            <tr
              key={r.key}
              className={
                linkedRows
                  ? "group/row relative focus-within:bg-canvas hover:bg-canvas"
                  : undefined
              }
            >
              <th
                scope="row"
                className="border-b border-line py-2 pr-1 pl-1 text-left font-normal"
              >
                {r.lead}
              </th>
              {extra && (
                <td
                  className={`border-b border-line px-1 py-2 whitespace-nowrap ${extra.className ?? ""}`}
                >
                  {r.extra}
                </td>
              )}
              {columns.map((c) => (
                <BoxCell key={c} row={r.row} column={c} tall={shooting} />
              ))}
            </tr>
          ))}
        </tbody>
      ))}
      {footer && (
        <tbody>
          <tr className="font-semibold">
            <th
              scope="row"
              className={`py-2 text-left ${footer.leadClassName ?? "pl-1"}`}
            >
              {footer.lead}
            </th>
            {extra && <td className={extra.className} />}
            {columns.map((c) =>
              footer.blank?.includes(c) ? (
                <td key={c} className="px-1 py-2 text-right text-ink-faint">
                  —
                </td>
              ) : (
                <BoxCell key={c} row={footer.row} column={c} tall={shooting} last />
              ),
            )}
          </tr>
        </tbody>
      )}
    </table>
  );
}

/**
 * Wraps a table that scrolls sideways (`StatTable`'s own scroller): hides
 * the scrollbar (a finger, a trackpad or the keyboard still scroll it, the
 * scroller is focusable), and fades the right edge while there are more
 * columns to see.
 */
export function ScrollShadow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const scroller = wrapper.current?.querySelector<HTMLElement>(".overflow-x-auto");
    if (!scroller) return;
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", label);
    const update = () =>
      setMore(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
    scroller.addEventListener("scroll", update, { passive: true });
    // Fires once right away, then on every size change: no setState in the effect body.
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [label]);

  return (
    <div
      ref={wrapper}
      className="relative -mx-4 [&_.overflow-x-auto]:[scrollbar-width:none] [&_.overflow-x-auto::-webkit-scrollbar]:hidden"
    >
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper to-transparent transition-opacity duration-200 motion-reduce:transition-none ${
          more ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function BoxCell({
  row,
  column,
  tall,
  last = false,
}: {
  row: StatRow;
  column: BoxColumnKey;
  /** Shooting group: rows hold two lines. */
  tall: boolean;
  last?: boolean;
}) {
  const { text, pct } = boxCell(row, column);
  return (
    <td
      className={`px-1 text-right whitespace-nowrap tabular-nums ${tall ? "py-1.5" : "py-2"} ${
        last ? "" : "border-b border-line"
      } ${
        column === "pir"
          ? "bg-accent-soft font-display text-[15px] font-bold"
          : column === "min"
            ? "text-ink-muted"
            : ""
      }`}
    >
      <span className="block">{text}</span>
      {pct && (
        <span className="block text-[11px] leading-tight text-ink-muted">{pct}</span>
      )}
    </td>
  );
}
