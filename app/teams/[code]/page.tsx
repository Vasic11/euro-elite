import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { type GameTab, GameTabs } from "@/components/games/GameTabs";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { GamesTab } from "@/components/teams/GamesTab";
import { type DepartedRow, RosterTab } from "@/components/teams/RosterTab";
import { TeamHeader } from "@/components/teams/TeamHeader";
import { TeamOverview } from "@/components/teams/TeamOverview";
import { TeamStatsTab } from "@/components/teams/TeamStatsTab";
import { BackButton, BackIcon } from "@/components/ui/BackButton";
import { getPlayers, getTeam, getTeams } from "@/lib/data/players";
import { getSeason } from "@/lib/data/season";
import { getStandings } from "@/lib/data/standings";
import { SEASON_LABEL } from "@/lib/euroleague/config";
import { rankMap, recentForm, teamGames } from "@/lib/stats/standings";
import {
  clubLeaders,
  clubStatRow,
  clubTransfers,
  recentMargins,
  rosterByPosition,
  standingsWindow,
  teamRecords,
  teamSplits,
  teamStatSections,
} from "@/lib/stats/teamView";

type Props = { params: Promise<{ code: string }> };

/**
 * Every club page is built ahead, at build time, also on a preview build:
 * the clubs of a season are known then. `dynamicParams = false` makes any
 * other code (a made-up URL, upper case) a 404 without rendering, so it never
 * reads the season cache entry.
 */
export const dynamicParams = false;

export async function generateStaticParams() {
  const teams = await getTeams();
  return teams.map((t) => ({ code: t.code.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const team = await getTeam((await params).code);
  return team
    ? {
        title: team.name,
        description: `${team.name}: head coach, roster with stats, results, schedule, season stats and standings.`,
      }
    : { title: "Team not found" };
}

/**
 * /teams/[code]: one static page with tabs Overview, Roster (#roster), Games
 * (#games), Stats (#stats) and Standings (#standings). Every panel is
 * rendered here, on the server; `GameTabs` only picks the visible one. The
 * old /results, /schedule and /standings pages redirect here (next.config).
 * Everything comes from the season entry (`getSeason`, shared by `getTeam`
 * and `getStandings` through React `cache`): no other cache read.
 */
export default async function TeamPage({ params }: Props) {
  const { code } = await params;
  const [team, season, standings, players] = await Promise.all([
    getTeam(code),
    getSeason(),
    getStandings(),
    getPlayers(),
  ]);
  if (!team) notFound();

  const { results, upcoming } = teamGames(team.code, season.schedule);
  const ranks = rankMap(standings);
  const row = standings.find((r) => r.team.code === team.code);
  const nextGame = upcoming[0];
  const sections = {
    averages: teamStatSections(
      season.clubs,
      season.schedule,
      season.totals,
      season.squads,
      team.code,
      "averages",
    ),
    totals: teamStatSections(
      season.clubs,
      season.schedule,
      season.totals,
      season.squads,
      team.code,
      "totals",
    ),
  };
  const transfers = clubTransfers(season.roster, team.code);
  const playerCodes = new Set(players.map((p) => p.code));
  const clubTotals = new Map(
    season.totals.filter((t) => t.teamCode === team.code).map((t) => [t.playerCode, t]),
  );
  const departed: DepartedRow[] = transfers.departures.map((transfer) => {
    const t = clubTotals.get(transfer.personCode);
    return {
      transfer,
      averages: t ? clubStatRow(t, "averages") : null,
      totals: t ? clubStatRow(t, "totals") : null,
      linked: playerCodes.has(transfer.personCode),
    };
  });

  const tabs: GameTab[] = [
    {
      id: "overview",
      label: "Overview",
      panel: (
        <TeamOverview
          teamCode={team.code}
          nextGame={nextGame}
          results={results}
          upcoming={upcoming}
          ranks={ranks}
          records={teamRecords(season.schedule, team.code)}
          margins={recentMargins(season.schedule, team.code)}
          standings={standingsWindow(standings, team.code)}
          leaders={clubLeaders(season.totals, players, team.code)}
          season={sections.averages.find((s) => s.id === "general")!.lines}
          transfers={transfers}
          playerCodes={playerCodes}
        />
      ),
    },
    {
      id: "roster",
      label: "Roster",
      panel: (
        <RosterTab
          groups={rosterByPosition(players, season.totals, team.code)}
          departed={departed}
          seasonLabel={SEASON_LABEL}
        />
      ),
    },
    {
      id: "games",
      label: "Games",
      panel: (
        <GamesTab
          teamCode={team.code}
          results={results}
          upcoming={upcoming}
          ranks={[...ranks]}
        />
      ),
    },
    {
      id: "stats",
      label: "Stats",
      panel: (
        <TeamStatsTab
          seasonLabel={SEASON_LABEL}
          sections={sections}
          games={results.length}
          splits={teamSplits(season.schedule, team.code, ranks)}
        />
      ),
    },
    {
      id: "standings",
      label: "Standings",
      shortLabel: "Table",
      panel: (
        <div className="space-y-3">
          <StandingsTable rows={standings} highlight={team.code} />
          <p className="text-right">
            <Link
              href="/standings"
              className="font-display text-base font-semibold text-accent-ink hover:underline"
            >
              Full table →
            </Link>
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <BackButton fallback="/teams" />
      <TeamHeader
        team={team}
        rank={row ? standings.indexOf(row) + 1 : null}
        form={row ? recentForm(row.lastTen) : []}
        nextGame={nextGame}
      />
      <GameTabs
        label="Team sections"
        tabs={tabs}
        stickUnder="navbar"
        back={<BackIcon fallback="/teams" />}
      />
    </div>
  );
}
