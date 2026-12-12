import Link from "next/link";

import { StandingsTable } from "@/components/standings/StandingsTable";
import type { StandingRow } from "@/lib/stats/standings";

/**
 * The compact standings with both clubs of the game marked, as in the games
 * pages' sidebar (`GamesShell`).
 */
export function StandingsCard({
  rows,
  highlight,
}: {
  rows: StandingRow[];
  highlight: string[];
}) {
  if (rows.length === 0) return null;
  return (
    <aside aria-label="Standings" className="min-w-0 space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
          Standings
        </h2>
        <Link
          href="/standings"
          className="text-sm font-semibold text-accent-ink underline-offset-4 hover:underline"
        >
          Full table
        </Link>
      </div>
      <StandingsTable rows={rows} compact highlight={highlight} />
    </aside>
  );
}
