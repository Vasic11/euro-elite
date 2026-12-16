"use client";

import { useClock } from "@/components/ui/useClock";
import { type RoundSummary, currentRound } from "@/lib/stats/homeView";

import { PanelSwitch, type SwitchPanel } from "./PanelSwitch";

/**
 * The round switch (last completed | next round) of the home page. Which
 * round is open follows `currentRound` and the browser's clock: the next round
 * opens by itself once it is less than 24 h away, until the user picks one.
 */
export function RoundSwitch({
  renderedAt,
  rounds,
  panels,
}: {
  renderedAt: number;
  rounds: RoundSummary[];
  /** Panel ids are round numbers. */
  panels: SwitchPanel[];
}) {
  const now = useClock(renderedAt);
  const current = currentRound(rounds, now);
  return <PanelSwitch label="Round" panels={panels} initial={String(current)} />;
}
