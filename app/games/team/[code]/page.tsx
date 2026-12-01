import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { GameList } from "@/components/games/GameList";
import { GamesFilters } from "@/components/games/GamesFilters";
import {
  getCurrentRound,
  getRoundOptions,
  getScheduleTeams,
  getTeamSeason,
} from "@/lib/data/rounds";
import { getStandings } from "@/lib/data/standings";
import { rankMap } from "@/lib/stats/standings";

type Props = { params: Promise<{ code: string }> };

/**
 * One club's games through the season. Built for every club at build time;
 * like the round pages, `dynamicParams` stays on and the code is checked
 * against the cached schedule (unknown club → 404).
 */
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

  const [rounds, teams, standings, current] = await Promise.all([
    getRoundOptions(),
    getScheduleTeams(),
    getStandings(),
    getCurrentRound(),
  ]);
  const { team, games } = data;
  const code = team.code.toLowerCase();
  const played = games.filter((g) => g.played);
  const upcoming = games.filter((g) => !g.played);
  const ranks = rankMap(standings);
  const from = `/games/team/${code}`;

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex items-center gap-4">
          {team.crestUrl && (
            <Image
              src={team.crestUrl}
              alt=""
              width={96}
              height={96}
              className="h-12 w-12 shrink-0 object-contain sm:h-14 sm:w-14"
            />
          )}
          <h1 className="font-display text-5xl leading-none font-extrabold uppercase sm:text-6xl">
            {team.shortName}
          </h1>
        </div>
        <p className="text-ink-muted">
          {games.length} games this season, {played.length} played, {upcoming.length} to
          go
        </p>
      </header>

      <GamesFilters
        rounds={rounds}
        teams={teams.map((t) => ({ code: t.code.toLowerCase(), name: t.shortName }))}
        round={null}
        team={code}
        currentRound={current?.round ?? null}
      />

      {upcoming.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold uppercase">Upcoming</h2>
          <GameList
            games={upcoming}
            highlight={team.code}
            empty=""
            ranks={ranks}
            from={from}
          />
        </section>
      )}

      {played.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold uppercase">Results</h2>
          <GameList
            games={played.toReversed()}
            highlight={team.code}
            empty=""
            ranks={ranks}
            from={from}
          />
        </section>
      )}
    </div>
  );
}
