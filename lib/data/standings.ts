import "server-only";

import {
  computeStandings,
  nextRound,
  teamGames,
  type Venue,
  venueTable,
} from "@/lib/stats/standings";
import {
  type StandingsViewData,
  standingsViewData,
  type VenueFilter,
} from "@/lib/stats/standingsView";

import { getSeason } from "./season";

export async function getStandings() {
  return computeStandings((await getSeason()).schedule);
}

/** Home or away games only (not an official table). */
export async function getVenueStandings(venue: Venue) {
  return venueTable((await getSeason()).schedule, venue);
}

/**
 * Data of the extra /standings views (calendar, margins, streaks) for every
 * game and for home / away games only. From the season entry already read
 * for the page: no extra read.
 */
export async function getStandingsViews(): Promise<
  Record<VenueFilter, StandingsViewData>
> {
  const { schedule } = await getSeason();
  return {
    all: standingsViewData(schedule, "all"),
    home: standingsViewData(schedule, "home"),
    away: standingsViewData(schedule, "away"),
  };
}

export async function getNextRound() {
  return nextRound((await getSeason()).schedule);
}

export async function getTeamGames(teamCode: string) {
  return teamGames(teamCode, (await getSeason()).schedule);
}
