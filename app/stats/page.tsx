import type { Metadata } from "next";

import {
  type LeaderBoardData,
  LeadersBoard,
  type LeaderRow,
} from "@/components/stats/LeadersBoard";
import { StatsShell } from "@/components/stats/StatsShell";
import { getPlayers } from "@/lib/data/players";
import { getSeason } from "@/lib/data/season";
import {
  formatLeaderValue,
  formatShotSplit,
  LEADER_BOARD_CATEGORIES,
  leaderBoard,
  type LeaderMode,
} from "@/lib/stats/leadersView";
import { playerSeasons } from "@/lib/stats/playersTableView";

export const metadata: Metadata = {
  title: "Leaders",
  description:
    "EuroLeague stat leaders this season: PIR, points, rebounds, assists, shooting and more, per game or totals.",
};

const MODES: LeaderMode[] = ["averages", "totals"];

/** /stats: the Stats section opens on the league leaders. */
export default async function StatsPage() {
  const [players, season] = await Promise.all([getPlayers(), getSeason()]);
  const seasons = playerSeasons(season.totals);
  const pool = players.flatMap((player) => {
    const s = seasons.get(player.code);
    return s ? [{ player, season: s }] : [];
  });

  const categories = LEADER_BOARD_CATEGORIES.map((category): LeaderBoardData => {
    const boards = Object.fromEntries(
      MODES.map((mode) => {
        const board = leaderBoard(pool, category, mode);
        const rows = board.entries.map(({ player, value, games, shots }): LeaderRow => ({
          code: player.code,
          name: player.name,
          imageUrl: player.imageUrl,
          team: player.team,
          value: formatLeaderValue(category, mode, value),
          detail: shots ? formatShotSplit(shots, games, mode) : undefined,
        }));
        return [mode, { rows, rule: board.rule }];
      }),
    ) as LeaderBoardData["boards"];
    const href = (mode: LeaderMode) => {
      const params = new URLSearchParams();
      if (category.column !== "pir") params.set("sort", category.column);
      if (mode === "totals") params.set("mode", "totals");
      const query = params.toString();
      return `/players${query ? `?${query}` : ""}`;
    };
    return {
      id: category.id,
      short: category.short,
      label: category.label,
      href: { averages: href("averages"), totals: href("totals") },
      boards,
    };
  });

  return (
    <StatsShell
      active="/stats"
      title="Leaders"
      description="The top 10 of the season in every category. Per game needs half the games of the most active player."
    >
      <LeadersBoard categories={categories} />
    </StatsShell>
  );
}
