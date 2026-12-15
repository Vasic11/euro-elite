"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export type MonthItem = {
  key: string;
  label: string;
  /** "selected": this page; "open": has games; "future": no game played yet. */
  state: "selected" | "open" | "future";
};

const PILL =
  "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 font-display text-lg font-semibold ring-1 ring-inset";

/**
 * The months of the race in ONE row that scrolls sideways when it does not
 * fit (a phone). The selected month is scrolled into the middle on load.
 * Months without a played game are muted and not links: there is nothing to
 * rank yet.
 */
export function MonthNav({ months }: { months: MonthItem[] }) {
  const scroller = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = scroller.current;
    const current = list?.querySelector<HTMLElement>("[aria-current='page']");
    if (!list || !current) return;
    // Only the row scrolls, never the page (scrollIntoView could move both).
    list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, []);

  return (
    <nav aria-label="Months">
      <ul
        ref={scroller}
        // Negative margin + padding: the row scrolls edge to edge on a phone, and
        // the focus ring of the first pill is not cut.
        className="relative -mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 sm:mx-0 sm:px-0.5"
      >
        {months.map((m) => (
          <li key={m.key} className="shrink-0">
            {m.state === "future" ? (
              <span
                aria-disabled="true"
                title="No games played yet"
                className={`${PILL} cursor-default bg-transparent text-ink-faint ring-line`}
              >
                {m.label}
              </span>
            ) : (
              <Link
                href={`/mvp/${m.key}`}
                aria-current={m.state === "selected" ? "page" : undefined}
                className={`${PILL} transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  m.state === "selected"
                    ? "bg-ink text-paper ring-ink"
                    : "bg-paper text-ink ring-line hover:ring-ink"
                }`}
              >
                {m.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
