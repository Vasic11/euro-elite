import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoxScore } from "@/components/games/BoxScore";
import { GameHeader } from "@/components/games/GameHeader";
import { type GameTab, GameTabs } from "@/components/games/GameTabs";
import { FinalOverview } from "@/components/games/overview/FinalOverview";
import { HeadToHead } from "@/components/games/overview/HeadToHead";
import { PreviewOverview } from "@/components/games/overview/PreviewOverview";
import { TeamStats } from "@/components/games/TeamStats";
import { BackButton } from "@/components/ui/BackButton";
import { getGamePreview } from "@/lib/data/gameCenter";
import { getGame, getPlayedGameCodes } from "@/lib/data/gameDetail";
import { getHeadToHead } from "@/lib/data/h2h";
import { getPlayers } from "@/lib/data/players";
import { isPreviewBuild, PREVIEW_GAMES, previewSample } from "@/lib/data/previewSample";
import { getStandings } from "@/lib/data/standings";
import type { GameDetail } from "@/lib/data/types";
import { gameState, teamBox } from "@/lib/stats/game";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";
import { rankMap } from "@/lib/stats/standings";

type Props = { params: Promise<{ code: string }> };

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
 * Team stats, Head to head), a scheduled one Preview and Head to head; the
 * active tab is in the URL hash (#h2h). Live will be a third state.
 */
export default async function GamePage({ params }: Props) {
  const { code } = await params;
  const game = await getGame(code);
  if (!game) notFound();

  const [standings, h2h] = await Promise.all([getStandings(), getHeadToHead(game)]);
  const state = gameState(game);

  return (
    <div className="space-y-6">
      <BackButton fallback="/games" />

      <GameHeader game={game} state={state} ranks={rankMap(standings)} />

      {state === "final" ? (
        <FinalGameCenter game={game} h2h={h2h} />
      ) : (
        <GameTabs
          label="Game sections"
          tabs={[
            {
              id: "preview",
              label: "Preview",
              panel: (
                <PreviewOverview
                  game={game}
                  preview={await getGamePreview(game)}
                  h2h={h2h}
                />
              ),
            },
            h2hTab(game, h2h),
          ]}
        />
      )}
    </div>
  );
}

/** The Head to head tab, the same before and after the game. */
function h2hTab(game: GameDetail, h2h: HeadToHeadData): GameTab {
  return {
    id: "h2h",
    label: "Head to head",
    shortLabel: "H2H",
    panel: <HeadToHead game={game} h2h={h2h} />,
  };
}

/**
 * The tabs of a played game. All four panels render here, on the server,
 * into the same static page; `GameTabs` only picks which one is visible.
 */
async function FinalGameCenter({ game, h2h }: { game: GameDetail; h2h: HeadToHeadData }) {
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
          panel: <FinalOverview game={game} headshots={headshots} h2h={h2h} />,
        },
        {
          id: "box-score",
          label: "Box score",
          panel: [game.home, game.away].map((side, i) => (
            <BoxScore
              key={side.team.code}
              team={side.team}
              box={teamBox(game.players, i === 0)}
              profiles={profiles}
            />
          )),
        },
        { id: "team-stats", label: "Team stats", panel: <TeamStats game={game} /> },
        h2hTab(game, h2h),
      ]}
    />
  );
}
