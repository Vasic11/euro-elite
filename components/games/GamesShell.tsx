import Link from "next/link";

import { StandingsTable } from "@/components/standings/StandingsTable";
import { SegmentedNav } from "@/components/ui/SegmentedNav";
import { getDefaultDay, getScheduleTeams } from "@/lib/data/rounds";
import { getStandings } from "@/lib/data/standings";

import { PagerMenu } from "./PagerMenu";

/**
 * Frame of the games index pages (by round, by date, one club): heading, the
 * "By round / By date" switch and the club picker, the page's own content,
 * and on lg the compact standings on the right. Phone: one column, the table
 * under the games. Everything comes from the season entry.
 */
export async function GamesShell({
  view,
  heading,
  team,
  children,
}: {
  view: "round" | "date" | "team";
  heading: React.ReactNode;
  /** Code of the club on screen (team view). */
  team?: string;
  children: React.ReactNode;
}) {
  const [standings, teams, day] = await Promise.all([
    getStandings(),
    getScheduleTeams(),
    getDefaultDay(),
  ]);

  return (
    // grid-cols-1 = minmax(0, 1fr): the column never grows past a phone screen
    // lg: the list is at most 45rem (73 - 24 - 2 gap) next to a 24rem table
    // (the compact table needs ~370px without scrolling)
    <div className="mx-auto grid max-w-[73rem] grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        {heading}

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <SegmentedNav
            label="Games view"
            options={[
              { href: "/games", label: "By round", current: view === "round" },
              ...(day
                ? [
                    {
                      href: `/games/date/${day}`,
                      label: "By date",
                      current: view === "date",
                    },
                  ]
                : []),
            ]}
          />
          <PagerMenu
            label={<span className="text-sm font-semibold">Club</span>}
            menuLabel="Clubs"
            align="right"
            buttonClassName="bg-canvas hover:bg-line"
            items={teams.map((t) => ({
              href: `/games/team/${t.code.toLowerCase()}`,
              label: t.shortName,
              current: t.code === team,
              team: t,
            }))}
          />
        </div>

        {children}
      </div>

      <aside
        aria-label="Standings"
        className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:self-start"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
            Standings
          </h2>
          <Link
            href="/standings"
            className="text-sm font-semibold text-accent-ink underline-offset-4 hover:underline"
          >
            Full table
          </Link>
        </div>
        <StandingsTable rows={standings} compact highlight={team} />
      </aside>
    </div>
  );
}
