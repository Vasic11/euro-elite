"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { STATS_LINKS, type StatsHref } from "@/components/layout/nav";

/**
 * The Stats parts as tabs under the title, below `lg` (the side menu takes
 * over from there). They look like the club page's tabs, but each one is a
 * link to its own page. On a 320 px phone they scroll sideways without a
 * scrollbar, and the current one is scrolled into view.
 */
export function StatsTabs({ active }: { active: StatsHref }) {
  const bar = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = bar.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !current) return;
    // scrollLeft, not scrollIntoView: that would scroll the page as well.
    const l = list.getBoundingClientRect();
    const c = current.getBoundingClientRect();
    if (c.right > l.right) list.scrollLeft += c.right - l.right + 16;
  }, [active]);

  return (
    <nav aria-label="Stats" className="-mt-2 mb-6 lg:hidden">
      <ul
        ref={bar}
        className="flex [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden border-b border-line [&::-webkit-scrollbar]:hidden"
      >
        {STATS_LINKS.map((link) => {
          const current = link.href === active;
          return (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`relative block px-2.5 py-3 font-display text-lg font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
                  current ? "text-ink" : "text-ink-muted hover:text-ink"
                }`}
              >
                {link.shortLabel}
                {current && (
                  <span
                    aria-hidden
                    className="absolute inset-x-2 -bottom-px h-[3px] rounded-t-full bg-accent"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
