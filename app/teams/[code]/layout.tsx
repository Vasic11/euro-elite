import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GameRow } from "@/components/games/GameRow";
import { TeamHeader } from "@/components/teams/TeamHeader";
import { TeamTabs } from "@/components/teams/TeamTabs";
import { BackButton } from "@/components/ui/BackButton";
import { getTeam, getTeams } from "@/lib/data/players";
import { getStandings, getTeamGames } from "@/lib/data/standings";
import { rankMap } from "@/lib/stats/standings";

type Props = { params: Promise<{ code: string }>; children: React.ReactNode };

/**
 * Every club page (and its tabs) is built ahead, at build time, also on a
 * preview build: the clubs of a season are known at build time.
 * `dynamicParams = false` makes any other code (a made-up URL, upper case)
 * a 404 without rendering, so it never reads the season cache entry.
 */
export const dynamicParams = false;

export async function generateStaticParams() {
  const teams = await getTeams();
  return teams.map((t) => ({ code: t.code.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const team = await getTeam((await params).code);
  return team
    ? {
        title: team.name,
        description: `${team.name}: head coach, results, schedule and roster by position.`,
      }
    : { title: "Team not found" };
}

/**
 * Zajednički deo svih stranica kluba (zaglavlje, naredna utakmica, tabovi).
 * Layout ostaje na ekranu dok se menjaju tabovi; menja se samo {children}.
 */
export default async function TeamLayout({ params, children }: Props) {
  const { code } = await params;
  const team = await getTeam(code);
  if (!team) notFound();

  const [{ results, upcoming }, standings] = await Promise.all([
    getTeamGames(team.code),
    getStandings(),
  ]);
  const nextGame = upcoming[0];
  const basePath = `/teams/${team.code.toLowerCase()}`;

  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <BackButton fallback="/teams" />
        <TeamHeader team={team} />
      </div>

      {nextGame && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold uppercase">Next game</h2>
          <ul>
            <GameRow game={nextGame} highlight={team.code} ranks={rankMap(standings)} />
          </ul>
        </section>
      )}

      <div className="space-y-8">
        <TeamTabs
          basePath={basePath}
          counts={{
            roster: team.players.length,
            results: results.length,
            schedule: upcoming.length,
          }}
        />
        {children}
      </div>
    </div>
  );
}
