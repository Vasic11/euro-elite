import { HomeSection } from "@/components/home/HomeSection";
import { MvpCard } from "@/components/home/MvpCard";
import { PanelSwitch, type SwitchPanel } from "@/components/home/PanelSwitch";
import { PlayerOfRound } from "@/components/home/PlayerOfRound";
import { RoundGames } from "@/components/home/RoundGames";
import { SeasonLeaders } from "@/components/home/SeasonLeaders";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { type HomeRound, getHomeRounds, getPlayerOfTheRound } from "@/lib/data/home";
import { getCurrentMonthRace, getNextMonth, getSeasonRace } from "@/lib/data/mvp";
import { getPlayers } from "@/lib/data/players";
import { getStandings } from "@/lib/data/standings";
import { SEASON_LABEL } from "@/lib/euroleague/config";

/**
 * Home: the round first. Server component; every number comes from the season
 * entry, the MVP entry and (player of the round) the last round's game entries.
 * Phone: one column. lg: round | player of the round + MVP | standings, with
 * the season leaders across the full width below.
 */
export default async function HomePage() {
  const [rounds, star, players, standings, monthRace, nextMonth, seasonRace] =
    await Promise.all([
      getHomeRounds(),
      getPlayerOfTheRound(),
      getPlayers(),
      getStandings(),
      getCurrentMonthRace(),
      getNextMonth(),
      getSeasonRace(),
    ]);

  const roundPanels = [rounds.last, rounds.next]
    .filter((r): r is HomeRound => r != null)
    .map((r): SwitchPanel => ({
      id: String(r.round),
      label: `Round ${r.round}`,
      link: {
        href: `/games/round/${r.round}`,
        label: `All ${r.games.length} games`,
      },
      panel: <RoundGames games={r.games} />,
    }));

  return (
    <div className="space-y-6 lg:space-y-10">
      {/* Compact: on a phone the round is visible without scrolling */}
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase">
          EuroLeague
        </h1>
        <p className="font-display text-xl font-semibold text-ink-muted">
          Season {SEASON_LABEL}
        </p>
      </header>

      {/* grid-cols-1 = minmax(0, 1fr): without it the implicit column is sized
          by its widest child and can grow past a phone screen */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:gap-8">
        {roundPanels.length > 0 && (
          <section aria-label="Games of the round" className="min-w-0">
            <PanelSwitch label="Round" panels={roundPanels} />
          </section>
        )}

        <div className="min-w-0 space-y-10">
          {star && (
            <HomeSection title="Player of the round">
              <PlayerOfRound star={star} />
            </HomeSection>
          )}
          <HomeSection title="MVP race">
            <MvpCard month={monthRace} nextMonth={nextMonth} season={seasonRace} />
          </HomeSection>
        </div>

        <HomeSection
          title="Standings"
          link={{ href: "/standings", label: "Full table" }}
          className="min-w-0"
        >
          <StandingsTable rows={standings} compact limit={10} />
        </HomeSection>
      </div>

      <HomeSection title="Season leaders" link={{ href: "/players", label: "All stats" }}>
        <SeasonLeaders players={players} categories={["points", "rebounds", "assists"]} />
      </HomeSection>
    </div>
  );
}
