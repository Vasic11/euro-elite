import type { Metadata } from "next";

import { PlayerTable, type PlayerTableEntry } from "@/components/players/PlayerTable";
import { StatsShell } from "@/components/stats/StatsShell";
import { getPlayers } from "@/lib/data/players";
import { getSeason } from "@/lib/data/season";
import { packSeason, playerSeasons } from "@/lib/stats/playersTableView";

export const metadata: Metadata = {
  title: "Players",
  description:
    "Every EuroLeague player this season in one table: per game, totals and per 36 minutes, sortable by any stat.",
};

export default async function PlayersPage() {
  const [players, season] = await Promise.all([getPlayers(), getSeason()]);
  const seasons = playerSeasons(season.totals);
  const entries = players.map((p): PlayerTableEntry => {
    const s = seasons.get(p.code);
    return {
      code: p.code,
      name: p.name,
      imageUrl: p.imageUrl,
      teamCode: p.team.code,
      position: p.position,
      country: p.country,
      transferred: p.previousClub !== null,
      out: p.outSince !== null,
      season: s ? packSeason(s) : null,
    };
  });

  return (
    <StatsShell
      active="/players"
      title="Players"
      description="Every player this season. Sort by any column; a row opens the player."
    >
      <PlayerTable players={entries} clubs={season.clubs} />
    </StatsShell>
  );
}
