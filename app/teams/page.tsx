import type { Metadata } from "next";

import { StatsShell } from "@/components/stats/StatsShell";
import { TeamTable } from "@/components/teams/TeamTable";
import { getSeason } from "@/lib/data/season";
import { getStandings } from "@/lib/data/standings";
import { teamTableLines } from "@/lib/stats/teamView";

export const metadata: Metadata = {
  title: "Teams",
  description:
    "All EuroLeague clubs side by side: record, points, shooting, rebounds and assists, per game or totals.",
};

export default async function TeamsPage() {
  const [season, standings] = await Promise.all([getSeason(), getStandings()]);
  const { clubs, schedule, totals, squads } = season;
  const lines = {
    averages: teamTableLines(clubs, schedule, totals, squads, "averages"),
    totals: teamTableLines(clubs, schedule, totals, squads, "totals"),
  };

  return (
    <StatsShell
      active="/teams"
      title="Teams"
      description="Every club this season, side by side. Sort by any column; a row opens the club."
    >
      <TeamTable lines={lines} tableOrder={standings.map((r) => r.team.code)} />
    </StatsShell>
  );
}
