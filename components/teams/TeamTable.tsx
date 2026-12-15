"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { ScrollShadow } from "@/components/games/BoxGroupTable";
import { ClubCrest } from "@/components/games/ClubCrest";
import { DataTable } from "@/components/stats/DataTable";
import { Segmented } from "@/components/ui/Segmented";
import type { StatMode } from "@/lib/stats/boxScore";
import { nextSort, sortRows, type SortState } from "@/lib/stats/sortRows";
import {
  PHONE_VIEWS,
  type PhoneView,
  pickColumns,
  sortKeyOf,
  TEAM_PHONE_GROUPS,
  teamColumns,
  teamShotColumns,
} from "@/lib/stats/tableColumns";
import type { TeamTableLine } from "@/lib/stats/teamView";

const COLUMNS = teamColumns();
const ALL_COLUMNS = [...COLUMNS, ...teamShotColumns()];

const MODES: { value: StatMode; label: string }[] = [
  { value: "averages", label: "Per game" },
  { value: "totals", label: "Totals" },
];

const DEFAULT_SORT: SortState = { key: "wl", dir: "desc" };

/**
 * All clubs side by side: record, points, shooting, boards. Per game or
 * totals, sorted by any column (wins by default, ties in table order). A row
 * opens the club.
 */
export function TeamTable({
  lines,
  tableOrder,
}: {
  lines: Record<StatMode, TeamTableLine[]>;
  /** Club codes in standings order: the tie-break of every sort. */
  tableOrder: string[];
}) {
  const [mode, setMode] = useState<StatMode>("averages");
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [view, setView] = useState<PhoneView>("basic");

  const rows = useMemo(() => {
    const place = new Map(tableOrder.map((code, i) => [code, i]));
    const column = ALL_COLUMNS.find((c) => sortKeyOf(c) === sort.key)!;
    return sortRows(
      lines[mode],
      column.value,
      sort.dir,
      (a, b) => (place.get(a.team.code) ?? 99) - (place.get(b.team.code) ?? 99),
    );
  }, [lines, mode, sort, tableOrder]);

  const caption = `Teams, ${mode === "totals" ? "season totals" : "per game"}, sorted by ${
    ALL_COLUMNS.find((c) => sortKeyOf(c) === sort.key)!.title
  }`;
  const table = (layout: "scroll" | "fit", columns: typeof COLUMNS) => (
    <DataTable
      caption={caption}
      items={rows}
      getKey={(l) => l.team.code}
      columns={columns}
      layout={layout}
      sort={sort}
      onSort={(key, lowerIsBetter) => setSort(nextSort(sort, key, lowerIsBetter))}
      rowHref={(l) => `/teams/${l.team.code.toLowerCase()}`}
      lead={{
        header: "Club",
        cell: (l, i) => (
          <span
            className={`flex min-w-0 items-center gap-2 ${layout === "fit" ? "" : "w-40"}`}
          >
            <span
              className={`w-5 shrink-0 text-right font-display text-sm font-semibold text-ink-faint tabular-nums ${
                layout === "fit" ? "max-[359px]:hidden" : ""
              }`}
            >
              {i + 1}
            </span>
            <ClubCrest team={l.team} className="size-5" width={40} />
            <Link
              href={`/teams/${l.team.code.toLowerCase()}`}
              title={l.team.shortName}
              className="min-w-0 truncate font-semibold outline-none hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent"
            >
              {l.team.shortName}
            </Link>
          </span>
        ),
      }}
    />
  );

  return (
    <div className="space-y-4">
      <Segmented label="Numbers" value={mode} options={MODES} onChange={setMode} />
      <div className="hidden overflow-hidden rounded-lg bg-paper ring-1 ring-line lg:block">
        {table("scroll", COLUMNS)}
      </div>
      <section className="space-y-4 rounded-lg bg-paper p-3 ring-1 ring-line lg:hidden">
        <Segmented
          label="Columns"
          fill
          value={view}
          options={PHONE_VIEWS}
          onChange={setView}
        />
        {view === "all" ? (
          <ScrollShadow label="Teams table, all columns">
            {table("scroll", COLUMNS)}
          </ScrollShadow>
        ) : (
          table("fit", pickColumns(ALL_COLUMNS, TEAM_PHONE_GROUPS[view]))
        )}
      </section>
      <p className="text-xs text-ink-muted">
        Points come from final scores, overtime included (the standings count regulation
        only). Box score columns are divided by the games with a box score.
      </p>
    </div>
  );
}
