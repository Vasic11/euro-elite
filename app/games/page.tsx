import type { Metadata } from "next";

import { RoundView } from "@/components/games/RoundView";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCurrentRound } from "@/lib/data/rounds";

export const metadata: Metadata = {
  title: "Games",
  description: "EuroLeague games by round: results with box scores and upcoming games.",
};

/**
 * /games: the round in progress or the next one. Static like the rest of the
 * site; it changes after a sync that changed rows (tag "db").
 */
export default async function GamesPage() {
  const data = await getCurrentRound();
  if (!data) {
    return <PageHeader title="Games" description="The schedule is not out yet." />;
  }
  return <RoundView data={data} currentRound={data.round} />;
}
