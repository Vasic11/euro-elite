"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

import { Segmented } from "@/components/ui/Segmented";

type Race = "month" | "season";

const OPTIONS: { value: Race; label: string }[] = [
  { value: "month", label: "Month" },
  { value: "season", label: "Season" },
];

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const fromHash = (): Race => (window.location.hash === "#season" ? "season" : "month");

/**
 * The two races of /mvp. From `lg` side by side, the month list with its
 * month picker on the left. Below `lg` one at a time, picked with
 * "Month | Season"; `#season` opens the season (the home page's "Full race"
 * link) and a switch rewrites the hash with replaceState, so it never adds a
 * back-button entry. Both panels are rendered on the server; this only hides
 * one, so the page stays static.
 */
export function MvpSwitch({
  months,
  month,
  season,
}: {
  /** The month picker, above the month race. */
  months: ReactNode;
  month: ReactNode;
  season: ReactNode;
}) {
  const race = useSyncExternalStore<Race>(subscribe, fromHash, () => "month");

  const pick = (next: Race) => {
    const url =
      next === "season" ? "#season" : window.location.pathname + window.location.search;
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  const hiddenOnPhone = (panel: Race) => (panel === race ? "" : "max-lg:hidden");

  return (
    <div className="space-y-6">
      <div className="lg:hidden">
        <Segmented label="Race" value={race} options={OPTIONS} onChange={pick} fill />
      </div>
      <div className={hiddenOnPhone("month")}>{months}</div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className={hiddenOnPhone("month")}>{month}</div>
        <div className={hiddenOnPhone("season")}>{season}</div>
      </div>
    </div>
  );
}
