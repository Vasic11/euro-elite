"use client";

import { useState } from "react";

import { Segmented } from "@/components/ui/Segmented";
import type { StandingRow, Venue } from "@/lib/stats/standings";

import { STANDINGS_GROUPS, type StandingsGroup, StandingsTable } from "./StandingsTable";

type View = "all" | Venue;

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "All" },
  { value: "home", label: "Home" },
  { value: "away", label: "Away" },
];

/**
 * The full table with its switches: All / Home / Away (when `home` and `away`
 * are given) and, on a phone, which group of columns to show. Every table is
 * computed on the server; this only picks one, so the page stays static.
 */
export function StandingsBoard({
  all,
  home,
  away,
  highlight,
}: {
  all: StandingRow[];
  home?: StandingRow[];
  away?: StandingRow[];
  highlight?: string;
}) {
  const [view, setView] = useState<View>("all");
  const [group, setGroup] = useState<StandingsGroup>("basic");
  const venues = home && away ? { home, away } : null;
  const rows = view === "all" || !venues ? all : venues[view];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {venues && (
          <Segmented label="Games" value={view} options={VIEWS} onChange={setView} />
        )}
        <div className="lg:hidden">
          <Segmented
            label="Columns"
            value={group}
            options={STANDINGS_GROUPS}
            onChange={setGroup}
          />
        </div>
      </div>
      {view !== "all" && (
        <p className="text-sm text-ink-muted">
          {view === "home" ? "Home" : "Away"} games only. Not the official table: ordered
          by wins, then point difference, then points scored.
        </p>
      )}
      <StandingsTable
        rows={rows}
        highlight={highlight}
        group={group}
        zones={view === "all"}
        caption={
          view === "all"
            ? undefined
            : `Regular season, ${view} games only. Not the official table.`
        }
      />
    </div>
  );
}
