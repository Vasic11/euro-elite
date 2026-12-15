import "server-only";

import {
  computeStandings,
  nextRound,
  teamGames,
  type Venue,
  venueTable,
} from "@/lib/stats/standings";

import { getSeason } from "./season";

export async function getStandings() {
  return computeStandings((await getSeason()).schedule);
}

/** Home or away games only (not an official table). */
export async function getVenueStandings(venue: Venue) {
  return venueTable((await getSeason()).schedule, venue);
}

export async function getNextRound() {
  return nextRound((await getSeason()).schedule);
}

export async function getTeamGames(teamCode: string) {
  return teamGames(teamCode, (await getSeason()).schedule);
}
