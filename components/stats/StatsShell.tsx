import Link from "next/link";
import type { ReactNode } from "react";

import { STATS_LINKS, type StatsHref } from "@/components/layout/nav";
import { PageHeader } from "@/components/ui/PageHeader";

import { StatsTabs } from "./StatsTabs";

/**
 * The frame of the five Stats pages (Leaders, Players, Teams, Standings, MVP
 * race). Each page renders it itself instead of a shared layout: the player
 * and club pages live under /players and /teams and must not get the menu.
 *
 * - Phone: the title, then the five parts as tabs (links, one page each).
 * - From `lg`: a 220 px side menu on the left that stays in view, the title
 *   and the page on the right.
 */
export function StatsShell({
  active,
  title,
  description,
  children,
}: {
  active: StatsHref;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Stats" className="hidden lg:block">
        <div className="sticky top-24">
          <p className="mb-3 px-3 font-display text-sm font-bold tracking-wide text-ink-faint uppercase">
            Stats
          </p>
          <ul className="space-y-1">
            {STATS_LINKS.map((link) => {
              const current = link.href === active;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={current ? "page" : undefined}
                    className={`relative block rounded-md px-3 py-2 font-display text-lg font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      current
                        ? "bg-paper text-ink ring-1 ring-line"
                        : "text-ink-muted hover:bg-paper hover:text-ink"
                    }`}
                  >
                    {current && (
                      <span
                        aria-hidden
                        className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-accent"
                      />
                    )}
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="min-w-0">
        <PageHeader title={title} description={description} />
        <StatsTabs active={active} />
        {children}
      </div>
    </div>
  );
}
