import { Featured } from "@/components/home/Featured";
import type { FeaturedStar } from "@/components/home/FeaturedCard";
import { HomeSection } from "@/components/home/HomeSection";
import { MvpCard } from "@/components/home/MvpCard";
import type { SwitchPanel } from "@/components/home/PanelSwitch";
import { PlayerOfRound } from "@/components/home/PlayerOfRound";
import { RoundSwitch } from "@/components/home/RoundSwitch";
import { SeasonBar } from "@/components/home/SeasonBar";
import { MatchList } from "@/components/games/MatchList";
import { SeasonLeaders } from "@/components/home/SeasonLeaders";
import { StandingsTable } from "@/components/standings/StandingsTable";
import {
  type HomeRound,
  getHomeRounds,
  getHomeView,
  getPlayerOfTheRound,
} from "@/lib/data/home";
import { getCurrentMonthRace, getNextMonth, getSeasonRace } from "@/lib/data/mvp";
import { getPlayers } from "@/lib/data/players";
import { getStandings } from "@/lib/data/standings";
import { SEASON_LABEL } from "@/lib/euroleague/config";
import { rankMap } from "@/lib/stats/standings";

/**
 * Home: where the season is, then the game that matters most right now.
 * Server component; every number comes from the season entry, the MVP entry
 * and (player of the round, best player of the featured final) the last
 * round's game entries. The season bar, the featured card and the open round
 * follow the browser's clock (`useClock`), because the page is static.
 *
 * Phone: one column (bar, featured, round, standings, player of the round,
 * season leaders, MVP). lg: featured across, then two columns: round and
 * standings | player of the round, season leaders and MVP.
 * xl: featured and player of the round (2/3) beside the round (1/3), then
 * one row of three: MVP race | season leaders | standings.
 */
export default async function HomePage() {
  const [view, rounds, star, players, standings, monthRace, nextMonth, seasonRace] =
    await Promise.all([
      getHomeView(),
      getHomeRounds(),
      getPlayerOfTheRound(),
      getPlayers(),
      getStandings(),
      getCurrentMonthRace(),
      getNextMonth(),
      getSeasonRace(),
    ]);

  const ranks = rankMap(standings);
  const roundPanels = [rounds.last, rounds.next]
    .filter((r): r is HomeRound => r != null)
    .map((r): SwitchPanel => ({
      id: String(r.round),
      label: `Round ${r.round}`,
      link: {
        href: `/games/round/${r.round}`,
        label: `All ${r.games.length} games`,
      },
      panel: <MatchList games={r.games} groupByDay ranks={ranks} />,
    }));

  const best = view.gameOfRoundStar;
  const featuredStar: FeaturedStar | null = best && {
    name: best.person.name,
    href: best.href,
    team: best.team.shortName,
    pir: best.line.pir,
    points: best.line.points,
    rebounds: best.line.rebounds,
    assists: best.line.assists,
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase">
          EuroLeague
        </h1>
        <p className="font-display text-xl font-semibold text-ink-muted">
          Season {SEASON_LABEL}
        </p>
      </header>

      <SeasonBar
        renderedAt={view.renderedAt}
        rounds={view.rounds}
        upcoming={view.candidates.map((g) => g.date)}
      />

      {/* grid-cols-1 = minmax(0, 1fr): without it the implicit column is sized
          by its widest child and can grow past a phone screen.
          The DOM order is the phone order: featured, then the left column
          (round, standings), then the right one (player of the round,
          leaders, MVP).
          lg: featured across, then the two columns side by side, each its
          own stack, so a short block never leaves a gap beside a tall one.
          xl: the column wrappers become `contents`, their blocks are grid
          items again: left (2/3) featured, then player of the round; right
          (1/3) the round, spanning both rows (the second row is 1fr, so the
          featured row is sized by the card alone). Then one row across,
          three equal columns starting level: MVP | leaders | standings. */}
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-8 xl:grid-cols-3 xl:grid-rows-[auto_1fr_auto]">
        <div className="min-w-0 lg:col-span-2 xl:col-start-1 xl:row-start-1">
          <Featured
            renderedAt={view.renderedAt}
            rounds={view.rounds}
            candidates={view.candidates}
            gameOfRound={view.gameOfRound}
            star={featuredStar}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-10 lg:gap-8 xl:contents">
          {roundPanels.length > 0 && (
            <section
              aria-label="Games of the round"
              className="min-w-0 xl:col-start-3 xl:row-span-2 xl:row-start-1"
            >
              <RoundSwitch
                renderedAt={view.renderedAt}
                rounds={view.rounds}
                panels={roundPanels}
              />
            </section>
          )}

          <HomeSection
            title="Standings"
            link={{ href: "/standings", label: "Full table" }}
            className="min-w-0 xl:col-start-3 xl:row-start-3"
          >
            <StandingsTable rows={standings} compact limit={10} />
          </HomeSection>
        </div>

        <div className="flex min-w-0 flex-col gap-10 lg:gap-8 xl:contents">
          {star && (
            <HomeSection
              title="Player of the round"
              className="min-w-0 xl:col-span-2 xl:col-start-1 xl:row-start-2"
            >
              <PlayerOfRound star={star} />
            </HomeSection>
          )}

          <HomeSection
            title="Season leaders"
            link={{ href: "/players", label: "All stats" }}
            className="min-w-0 xl:col-start-2 xl:row-start-3"
          >
            <SeasonLeaders players={players} compact />
          </HomeSection>

          <HomeSection title="MVP race" className="min-w-0 xl:col-start-1 xl:row-start-3">
            <MvpCard month={monthRace} nextMonth={nextMonth} season={seasonRace} />
          </HomeSection>
        </div>
      </div>
    </div>
  );
}
