"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { BoxAvatar } from "@/components/games/BoxAvatar";
import { avatarSizes } from "@/components/players/PlayerAvatar";
import { ClubCrest } from "@/components/games/ClubCrest";
import { playerHref } from "@/components/players/links";
import { useQueryParams } from "@/components/stats/useQueryParams";
import { Segmented } from "@/components/ui/Segmented";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { LeaderMode } from "@/lib/stats/leadersView";

export type LeaderRow = {
  code: string;
  name: string;
  imageUrl: string | null;
  team: TeamSummary;
  /** Already formatted ("17.3", "45.2%", "28:14"). */
  value: string;
  /** Percentages: made–attempted before the value ("2.8–7.0", "45–112"). */
  detail?: string;
};

export type LeaderBoardData = {
  id: string;
  short: string;
  label: string;
  /** "/players?sort=pts" for "All players by PTS". */
  href: Record<LeaderMode, string>;
  boards: Record<LeaderMode, { rows: LeaderRow[]; rule: string | null }>;
};

const MODES: { value: LeaderMode; label: string }[] = [
  { value: "averages", label: "Per game" },
  { value: "totals", label: "Totals" },
];

/**
 * The Leaders page: category chips, Per game / Totals and the top 10. Every
 * list comes ready from the server (all categories × both modes); this only
 * picks one. The choice lives in the query (`/stats?cat=3p&mode=totals`), read
 * in the browser like the sort of /players, so a link opens the same list.
 */
export function LeadersBoard({ categories }: { categories: LeaderBoardData[] }) {
  const [params, setQuery] = useQueryParams();
  const id = categories.find((c) => c.id === params.get("cat"))?.id ?? categories[0].id;
  const mode: LeaderMode = params.get("mode") === "totals" ? "totals" : "averages";
  const setId = (next: string) =>
    setQuery({ cat: next === categories[0].id ? null : next });
  const setMode = (next: LeaderMode) =>
    setQuery({ mode: next === "totals" ? "totals" : null });
  const chips = useRef<HTMLDivElement>(null);

  // Keep the chosen chip in view. scrollLeft, not scrollIntoView: that would
  // scroll the page as well.
  useEffect(() => {
    const bar = chips.current;
    const chip = bar?.querySelector<HTMLElement>("[data-selected]");
    if (!bar || !chip) return;
    const b = bar.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    if (c.left < b.left) bar.scrollLeft -= b.left - c.left + 16;
    else if (c.right > b.right) bar.scrollLeft += c.right - b.right + 16;
  }, [id]);
  const category = categories.find((c) => c.id === id)!;
  const { rows, rule } = category.boards[mode];

  return (
    <div className="space-y-5">
      {/* One row that scrolls sideways (no scrollbar) and bleeds to the screen
          edge on a phone; the chosen chip is kept in view */}
      <div
        ref={chips}
        className="-mx-4 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-4 py-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0.5 [&::-webkit-scrollbar]:hidden"
        role="radiogroup"
        aria-label="Category"
      >
        {categories.map((c) => {
          const selected = c.id === id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={c.label}
              data-selected={selected || undefined}
              onClick={() => setId(c.id)}
              className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 font-display text-base font-semibold ring-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                selected
                  ? "bg-ink text-paper ring-ink"
                  : "bg-paper text-ink ring-line hover:ring-ink"
              }`}
            >
              {c.short}
            </button>
          );
        })}
      </div>

      <section className="rounded-lg bg-paper ring-1 ring-line">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase">
              {category.label}
            </h2>
            {rule && <p className="text-xs text-ink-muted">{rule}</p>}
          </div>
          <Segmented label="Numbers" value={mode} options={MODES} onChange={setMode} />
        </div>

        {rows.length === 0 ? (
          <p className="p-8 text-center text-ink-muted">No player qualifies yet.</p>
        ) : (
          <ol>
            {rows.map((row, i) => (
              <li key={row.code} className="border-b border-line last:border-b-0">
                <LeaderLine row={row} rank={i + 1} />
              </li>
            ))}
          </ol>
        )}

        <div className="border-t border-line p-3">
          <Link
            href={category.href[mode]}
            className="inline-flex items-center gap-1 rounded px-1 font-display text-lg font-semibold text-accent-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            All players by {category.short}
            <span aria-hidden>→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

/** One leader; the first is a larger row on a soft orange band. */
function LeaderLine({ row, rank }: { row: LeaderRow; rank: number }) {
  const first = rank === 1;
  return (
    <Link
      href={playerHref(row.code)}
      className={`group flex min-w-0 items-center gap-3 px-4 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
        first ? "bg-accent-soft py-4 hover:bg-accent-soft" : "py-2.5"
      }`}
    >
      <span
        className={`w-6 shrink-0 text-right font-display font-bold tabular-nums ${
          first ? "text-2xl text-accent-ink" : "text-lg text-ink-faint"
        }`}
      >
        {rank}
      </span>
      <BoxAvatar
        imageUrl={row.imageUrl}
        name={row.name}
        teamCode={row.team.code}
        className={first ? "size-12!" : ""}
        sizes={avatarSizes(first ? 48 : 28)}
      />
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate font-semibold group-hover:text-accent-ink ${
            first ? "font-display text-xl" : ""
          }`}
        >
          {row.name}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
          <ClubCrest team={row.team} className="size-4" width={40} />
          <span className="truncate">{row.team.shortName}</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col-reverse items-end sm:flex-row sm:items-baseline sm:gap-2">
        {row.detail && (
          <span
            className={`font-display font-semibold text-ink-muted tabular-nums ${
              first ? "text-base" : "text-sm"
            }`}
          >
            {row.detail}
          </span>
        )}
        <span
          className={`font-display font-bold tabular-nums ${first ? "text-3xl max-[359px]:text-2xl" : "text-xl"}`}
        >
          {row.value}
        </span>
      </span>
    </Link>
  );
}
