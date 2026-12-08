import type { Metadata } from "next";
import Link from "next/link";

import { STATS_LINKS } from "@/components/layout/nav";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Stats",
  description: "Players, teams, standings and the MVP race of this EuroLeague season.",
};

/** The Stats section on a phone: one place that leads to every stats page. */
export default function StatsPage() {
  return (
    <div>
      <PageHeader
        title="Stats"
        description="Everything we compute from the box scores."
      />
      <ul className="grid gap-3 sm:grid-cols-2">
        {STATS_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="group block h-full rounded-lg bg-paper p-5 ring-1 ring-line transition-[box-shadow,translate] duration-200 outline-none hover:-translate-y-px hover:shadow-[0_6px_18px_-10px_rgb(0_0_0/0.35)] hover:ring-ink/20 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span>
                <span className="block font-display text-2xl font-bold uppercase transition-colors group-hover:text-accent-ink">
                  {link.label}
                </span>
                <span className="mt-1 block text-sm text-ink-muted">
                  {link.description}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
