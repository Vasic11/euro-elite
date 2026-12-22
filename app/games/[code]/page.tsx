import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BoxScore } from "@/components/games/BoxScore";
import { BoxScoreMobile } from "@/components/games/BoxScoreMobile";
import { mobileBoxTeam } from "@/components/games/boxData";
import { finalLabel, GAME_HEADER_ID, GameHeader } from "@/components/games/GameHeader";
import { type GameTab, GameTabs } from "@/components/games/GameTabs";
import { LiveGameTabs } from "@/components/games/LiveGameTabs";
import type { LiveRosterPlayer } from "@/components/games/LiveBoxScore";
import { LiveNote } from "@/components/games/LiveNote";
import { FinalOverview } from "@/components/games/overview/FinalOverview";
import { HeadToHead } from "@/components/games/overview/HeadToHead";
import { PreviewOverview } from "@/components/games/overview/PreviewOverview";
import { type PanelPlayer, PlayerPanelProvider } from "@/components/games/PlayerPanel";
import { StickyScoreBar } from "@/components/games/StickyScoreBar";
import { TeamStatistics } from "@/components/games/TeamStatistics";
import { BackButton, BackIcon } from "@/components/ui/BackButton";
import { getGamePreview } from "@/lib/data/gameCenter";
import { getGame, getPlayedGameCodes } from "@/lib/data/gameDetail";
import { getHeadToHead } from "@/lib/data/h2h";
import { getPlayers } from "@/lib/data/players";
import { prerenderGameCodes } from "@/lib/data/prerender";
import { isPreviewBuild, PREVIEW_GAMES, previewSample } from "@/lib/data/previewSample";
import { getSeason } from "@/lib/data/season";
import { getStandings } from "@/lib/data/standings";
import type { GameDetail } from "@/lib/data/types";
import { formatTime } from "@/lib/euroleague/format";
import { statRow } from "@/lib/stats/boxScore";
import { gameState, teamBox } from "@/lib/stats/game";
import { seasonMeetings } from "@/lib/stats/gameCenter";
import { nextGames, type NeighborGame, previousGames } from "@/lib/stats/gameNeighbors";
import type { HeadToHead as HeadToHeadData } from "@/lib/stats/h2h";
import type { StandingRow } from "@/lib/stats/standings";

type Props = { params: Promise<{ code: string }> };

/**
 * A production build renders ahead only the last two played rounds and the
 * next one (`prerenderGameCodes`: every game page is ~1.8 MB of build output);
 * every other game renders on its first visit (`dynamicParams` stays on) and
 * is then cached like the rest. A preview build renders only a sample, because
 * every game writes its own cache entry.
 */
export async function generateStaticParams() {
  const codes = isPreviewBuild()
    ? previewSample(await getPlayedGameCodes(), PREVIEW_GAMES)
    : prerenderGameCodes((await getSeason()).schedule, Date.now());
  return codes.map((code) => ({ code }));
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
 * Statistics, H2H), a scheduled one Preview and H2H; the active tab is in the
 * URL hash (#box, #stats, #h2h). Everything comes from three cache entries:
 * the game (game-v4), the season and the pair's history. While an unplayed
 * game is live, the header and the sticky bar show score, period and clock
 * from /api/live (polled in the browser only, the page stays static); live by
 * the browser's clock without live data, "LIVE" (or the synced score) and
 * `LiveNote`. On this page the browser polls /api/live/game/[code] instead,
 * which adds the live box score: a "Box score" tab joins Preview/H2H while it
 * is live (`LiveGameTabs`), until the sync marks the game played and the page
 * renders the played layout from the database.
 */
export default async function GamePage({ params }: Props) {
  const { code } = await params;
  const game = await getGame(code);
  if (!game) notFound();

  const [standings, h2h, season] = await Promise.all([
    getStandings(),
    getHeadToHead(game),
    getSeason(),
  ]);
  const state = gameState(game);
  const final = state === "final";
  const seasonGames = seasonMeetings(
    game.home.team.code,
    game.away.team.code,
    season.schedule,
    game.gameCode,
  );
  // The other games of both clubs, from the same schedule: no extra read.
  const ref = { gameCode: game.gameCode, home: game.home.team, away: game.away.team };
  const places = new Map<string, { rank: number; row: StandingRow }>(
    standings.map((row, i) => [row.team.code, { rank: i + 1, row }]),
  );
  const periods = Math.max(game.home.partials.length, game.away.partials.length);

  const h2hTab: GameTab = {
    id: "h2h",
    label: "H2H",
    panel: <HeadToHead game={game} h2h={h2h} seasonGames={seasonGames} />,
  };

  return (
    <div className="space-y-6">
      <BackButton fallback="/games" floating="gutter" />

      <GameHeader game={game} state={state} standings={places} />
      <StickyScoreBar
        headerId={GAME_HEADER_ID}
        home={{
          team: game.home.team,
          score: final ? game.home.score : null,
          won: final && game.home.score > game.away.score,
        }}
        away={{
          team: game.away.team,
          score: final ? game.away.score : null,
          won: final && game.away.score > game.home.score,
        }}
        status={final ? finalLabel(periods).sticky : formatTime(game.date)}
        pending={
          final
            ? undefined
            : {
                gameCode: game.gameCode,
                date: game.date,
                homeScore: game.home.score,
                awayScore: game.away.score,
              }
        }
      />
      {!final && <LiveNote gameCode={game.gameCode} date={game.date} />}

      {final ? (
        <FinalGameCenter
          game={game}
          h2h={h2h}
          h2hTab={h2hTab}
          standings={standings}
          next={nextGames(ref, season.schedule)}
        />
      ) : (
        <LiveGameTabs
          label="Game sections"
          back={<BackIcon fallback="/games" />}
          gameCode={game.gameCode}
          date={game.date}
          home={game.home.team}
          away={game.away.team}
          roster={await liveRoster(game)}
          tabs={[
            {
              id: "preview",
              label: "Preview",
              panel: (
                <PreviewOverview
                  game={game}
                  preview={await getGamePreview(game)}
                  h2h={h2h}
                  standings={standings}
                  previous={previousGames(ref, season.schedule)}
                />
              ),
            },
            h2hTab,
          ]}
        />
      )}
    </div>
  );
}

/**
 * Names and photos for the live box score: the players of both clubs from the
 * season data the page already reads (no cache entry of its own).
 */
async function liveRoster(game: GameDetail): Promise<LiveRosterPlayer[]> {
  const clubs = new Set([game.home.team.code, game.away.team.code]);
  return (await getPlayers())
    .filter((p) => clubs.has(p.team.code))
    .map((p) => ({ personCode: p.code, name: p.name, imageUrl: p.imageUrl }));
}

/**
 * The tabs of a played game. All four panels render here, on the server,
 * into the same static page; `GameTabs` only picks which one is visible. The
 * box score is rendered twice: the full table from `lg`, the phone version
 * (one team and one group of columns at a time) below it.
 */
async function FinalGameCenter({
  game,
  h2h,
  h2hTab,
  standings,
  next,
}: {
  game: GameDetail;
  h2h: HeadToHeadData;
  h2hTab: GameTab;
  standings: StandingRow[];
  next: NeighborGame[];
}) {
  // Same cached season data as every other page: no query of its own.
  const players = await getPlayers();
  const profiles = new Set(players.map((p) => p.code));
  const headshots = new Map(players.map((p) => [p.code, p.imageUrl]));
  const boxes = [teamBox(game.players, true), teamBox(game.players, false)] as const;

  const panelPlayers: PanelPlayer[] = game.players
    .filter((p) => p.line.seconds > 0)
    .map((p) => ({
      personCode: p.personCode,
      name: p.name,
      dorsal: p.dorsal,
      started: p.line.started,
      team: (p.isHome ? game.home : game.away).team,
      imageUrl: headshots.get(p.personCode) ?? null,
      hasProfile: profiles.has(p.personCode),
      row: statRow([p.line], "totals")!,
    }));

  return (
    <PlayerPanelProvider players={panelPlayers}>
      <GameTabs
        label="Game sections"
        back={<BackIcon fallback="/games" />}
        tabs={[
          {
            id: "overview",
            label: "Overview",
            panel: (
              <FinalOverview
                game={game}
                headshots={headshots}
                h2h={h2h}
                standings={standings}
                next={next}
              />
            ),
          },
          {
            id: "box",
            label: "Box score",
            panel: (
              <>
                <div className="hidden space-y-6 lg:block">
                  {[game.home, game.away].map((side, i) => (
                    <BoxScore
                      key={side.team.code}
                      team={side.team}
                      box={boxes[i]}
                      profiles={profiles}
                      headshots={headshots}
                    />
                  ))}
                </div>
                <div className="lg:hidden">
                  <BoxScoreMobile
                    teams={[
                      mobileBoxTeam(game.home.team, boxes[0], headshots),
                      mobileBoxTeam(game.away.team, boxes[1], headshots),
                    ]}
                  />
                </div>
              </>
            ),
          },
          { id: "stats", label: "Statistics", panel: <TeamStatistics game={game} /> },
          h2hTab,
        ]}
      />
    </PlayerPanelProvider>
  );
}
