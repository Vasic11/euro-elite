import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BoxScore } from "@/components/games/BoxScore";
import { GameHeader } from "@/components/games/GameHeader";
import { GameTabs } from "@/components/games/GameTabs";
import { FinalOverview } from "@/components/games/overview/FinalOverview";
import { PreviewOverview } from "@/components/games/overview/PreviewOverview";
import { TeamStats } from "@/components/games/TeamStats";
import { BackLink } from "@/components/ui/BackLink";
import { ContextBackLink } from "@/components/ui/ContextBackLink";
import { getGamePreview } from "@/lib/data/gameCenter";
import { getGame, getPlayedGameCodes } from "@/lib/data/gameDetail";
import { getPlayers, getTeams } from "@/lib/data/players";
import { isPreviewBuild, PREVIEW_GAMES, previewSample } from "@/lib/data/previewSample";
import { getStandings } from "@/lib/data/standings";
import type { GameDetail } from "@/lib/data/types";
import { gameState, teamBox } from "@/lib/stats/game";
import { rankMap } from "@/lib/stats/standings";

type Props = { params: Promise<{ code: string }> };

const HOME = { href: "/", label: "Home" };

/**
 * Every played game is rendered ahead, at build time; unplayed ones (and games
 * played after the build) on their first visit. A preview build renders only
 * a sample, because every game writes its own cache entry.
 */
export async function generateStaticParams() {
  const codes = await getPlayedGameCodes();
  return (isPreviewBuild() ? previewSample(codes, PREVIEW_GAMES) : codes).map((code) => ({
    code,
  }));
}

function title(game: GameDetail): string {
  const { home, away } = game;
  return game.played
    ? `${home.team.shortName} ${home.score}–${away.score} ${away.team.shortName}`
    : `${home.team.shortName} vs ${away.team.shortName}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await getGame((await params).code);
  return game
    ? {
        title: `${title(game)}, round ${game.round}`,
        description: game.played
          ? `${title(game)}: box score, points by quarter and attendance, round ${game.round}.`
          : `${title(game)}, round ${game.round}: date and arena.`,
      }
    : { title: "Game not found" };
}

/**
 * Game center: /games/[code]. A played game has tabs (Overview, Box score,
 * Team stats, the active one in the URL hash); a scheduled one only the
 * overview, comparing the clubs from the season cache. Live will be a third
 * state.
 */
export default async function GamePage({ params }: Props) {
  const { code } = await params;
  const game = await getGame(code);
  if (!game) notFound();

  const [teams, standings] = await Promise.all([getTeams(), getStandings()]);
  const teamNames = Object.fromEntries(
    teams.map((t) => [t.code.toLowerCase(), t.shortName]),
  );
  const state = gameState(game);

  return (
    <div className="space-y-6">
      <Suspense fallback={<BackLink href={HOME.href} label={HOME.label} />}>
        <ContextBackLink teamNames={teamNames} fallback={HOME} />
      </Suspense>

      <GameHeader game={game} state={state} ranks={rankMap(standings)} />

      {state === "final" ? (
        <FinalGameCenter game={game} />
      ) : (
        <PreviewOverview game={game} preview={await getGamePreview(game)} />
      )}
    </div>
  );
}

/**
 * The tabs of a played game. All three panels render here, on the server,
 * into the same static page; `GameTabs` only picks which one is visible.
 */
async function FinalGameCenter({ game }: { game: GameDetail }) {
  // Same cached season data as every other page: no query of its own.
  const players = await getPlayers();
  const profiles = new Set(players.map((p) => p.code));
  const headshots = new Map(players.map((p) => [p.code, p.imageUrl]));
  return (
    <GameTabs
      label="Game sections"
      tabs={[
        {
          id: "overview",
          label: "Overview",
          panel: <FinalOverview game={game} headshots={headshots} />,
        },
        {
          id: "box-score",
          label: "Box score",
          panel: [game.home, game.away].map((side, i) => (
            <BoxScore
              key={side.team.code}
              team={side.team}
              box={teamBox(game.players, i === 0)}
              gameCode={game.gameCode}
              profiles={profiles}
            />
          )),
        },
        { id: "team-stats", label: "Team stats", panel: <TeamStats game={game} /> },
      ]}
    />
  );
}
