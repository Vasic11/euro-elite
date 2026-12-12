import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ClubCrest } from "@/components/games/ClubCrest";
import { GamesShell } from "@/components/games/GamesShell";
import { MatchList } from "@/components/games/MatchList";
import { getScheduleTeams, getTeamSeason } from "@/lib/data/rounds";

type Props = { params: Promise<{ code: string }> };

/**
 * One club's games through the season. Built for every club at build time,
 * also on a preview build. `dynamicParams = false`: the clubs of a season are
 * known at build time, so any other code is a 404 without rendering and never
 * reads the season cache entry.
 */
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getScheduleTeams()).map((t) => ({ code: t.code.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getTeamSeason((await params).code);
  return data
    ? {
        title: `${data.team.shortName} games`,
        description: `Every ${data.team.name} game this season: results, box scores and upcoming games.`,
      }
    : { title: "Team not found" };
}

export default async function TeamGamesPage({ params }: Props) {
  const data = await getTeamSeason((await params).code);
  if (!data) notFound();

  const { team, games } = data;
  const played = games.filter((g) => g.played);
  const upcoming = games.filter((g) => !g.played);

  return (
    <GamesShell
      view="team"
      team={team.code}
      heading={
        <header className="space-y-2">
          {/* gap-4: an enlarged crest (CREST_SCALE, Milano) stays clear of the name */}
          <div className="flex min-w-0 items-center gap-4">
            <ClubCrest team={team} width={96} className="size-11" />
            <h1 className="min-w-0 truncate font-display text-4xl leading-none font-extrabold uppercase">
              {team.shortName}
            </h1>
          </div>
          <p className="text-sm text-ink-muted">
            {games.length} games this season · {played.length} played · {upcoming.length}{" "}
            to go
          </p>
        </header>
      }
    >
      {upcoming.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-xl font-extrabold uppercase">Upcoming</h2>
          <MatchList games={upcoming} showDate highlight={team.code} />
        </section>
      )}

      {played.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-xl font-extrabold uppercase">Results</h2>
          <MatchList games={played.toReversed()} showDate highlight={team.code} />
        </section>
      )}
    </GamesShell>
  );
}
