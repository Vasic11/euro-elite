"use client";

import { useState } from "react";

import { useQueryParams } from "@/components/stats/useQueryParams";
import { Dropdown } from "@/components/ui/Dropdown";
import { Segmented } from "@/components/ui/Segmented";
import { BIG_MARGIN, CLOSE_MARGIN } from "@/lib/stats/teamView";
import type { StandingRow } from "@/lib/stats/standings";
import type { StandingsViewData, VenueFilter } from "@/lib/stats/standingsView";

import { STANDINGS_GROUPS, type StandingsGroup, StandingsTable } from "./StandingsTable";
import { STANDINGS_VIEWS, type StandingsView, viewColumns } from "./standingsViewColumns";

const VENUES: { value: VenueFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
];

const pick = <T extends string>(
  value: string | null,
  options: { value: T }[],
  fallback: T,
) => options.find((o) => o.value === value)?.value ?? fallback;

/**
 * The full table with its switches: All / Home / Away (when `home` and `away`
 * are given), the "View" menu (when `views` is given, only on /standings) and,
 * on a phone, which group of columns the standard view shows. Every table is
 * computed on the server; this only picks one, so the page stays static.
 * On /standings the view and venue live in the query (`?view=gb&venue=home`),
 * read in the browser like the sort of /players.
 */
export function StandingsBoard({
  all,
  home,
  away,
  views,
  highlight,
}: {
  all: StandingRow[];
  home?: StandingRow[];
  away?: StandingRow[];
  /** Data of the extra views for every game, home and away only. */
  views?: Record<VenueFilter, StandingsViewData>;
  highlight?: string;
}) {
  const [params, setQuery] = useQueryParams();
  const [localVenue, setLocalVenue] = useState<VenueFilter>("all");
  const [group, setGroup] = useState<StandingsGroup>("basic");
  const venues = home && away ? { home, away } : null;

  // Only /standings (with `views`) keeps its state in the URL.
  const venue: VenueFilter = !venues
    ? "all"
    : views
      ? pick(params.get("venue"), VENUES, "all")
      : localVenue;
  const view: StandingsView = views
    ? pick(params.get("view"), STANDINGS_VIEWS, "standard")
    : "standard";
  const setVenue = (next: VenueFilter) =>
    views ? setQuery({ venue: next === "all" ? null : next }) : setLocalVenue(next);
  const setView = (next: StandingsView) =>
    setQuery({ view: next === "standard" ? null : next });

  const rows = venue === "all" || !venues ? all : venues[venue];
  const columns = views ? viewColumns(view, rows, views[venue]) : undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {venues && (
          <Segmented label="Games" value={venue} options={VENUES} onChange={setVenue} />
        )}
        {views && (
          <Dropdown
            label="View"
            value={view}
            options={STANDINGS_VIEWS}
            onChange={setView}
          />
        )}
        {view === "standard" && (
          <div className="lg:hidden">
            <Segmented
              label="Columns"
              value={group}
              options={STANDINGS_GROUPS}
              onChange={setGroup}
            />
          </div>
        )}
      </div>
      {venue !== "all" && (
        <p className="text-sm text-ink-muted">
          {venue === "home" ? "Home" : "Away"} games only. Not the official table: ordered
          by wins, then point difference, then points scored.
        </p>
      )}
      <StandingsTable
        rows={rows}
        highlight={highlight}
        group={group}
        columns={columns}
        scroll={view === "calendar"}
        zones={venue === "all"}
        caption={
          venue === "all"
            ? undefined
            : `Regular season, ${venue} games only. Not the official table.`
        }
      />
      {view === "gb" && (
        <p className="text-sm text-ink-muted">
          Games behind the first club: half the difference in wins plus half the
          difference in losses.
        </p>
      )}
      {view === "calendar" && (
        <p className="text-sm text-ink-muted">
          Record in each month (Belgrade time). Best month in green, worst in red (at
          least 3 games).
        </p>
      )}
      {view === "margins" && (
        <p className="text-sm text-ink-muted">
          Record by the final score, overtime included: close games (≤{CLOSE_MARGIN}{" "}
          points), in between, and big ones ({BIG_MARGIN}+). Same limits as the splits on
          the club pages.
        </p>
      )}
      {view === "streaks" && (
        <p className="text-sm text-ink-muted">
          Current run, the longest runs of wins and losses this season, and the last 10
          games.
        </p>
      )}
    </div>
  );
}
