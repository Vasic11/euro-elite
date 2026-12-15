/**
 * Shapes the data layer works with, independent of where the data comes from
 * (database now, EuroLeague API before). Pages and components still only see
 * the domain types from lib/euroleague/types.ts.
 */
import type {
  BoxLine,
  PlayerClubTotals,
  ScheduledGame,
  TeamSquad,
} from "@/lib/stats/aggregate";
import type { DetailedBoxLine, PlayerGameLine } from "@/lib/stats/boxScore";
import type { GamePlayerLine } from "@/lib/stats/game";
import { DETAIL_TOTAL_KEYS, type DetailedClubTotals } from "@/lib/stats/teamView";
import type { Position, TeamSummary } from "@/lib/euroleague/types";

export type {
  BoxLine,
  DetailedBoxLine,
  GamePlayerLine,
  PlayerClubTotals,
  PlayerGameLine,
  ScheduledGame,
  TeamSquad,
};

/**
 * One (player, club) row of the season entry: `PlayerClubTotals` plus the
 * detailed box score columns of the club page. Every function that takes
 * `PlayerClubTotals` takes it.
 */
export type SeasonTotals = DetailedClubTotals;
export { DETAIL_TOTAL_KEYS };

/** One contract between a person and a club, already mapped to display values. */
export type RosterEntry = {
  /** "J" player, "E" head coach, "A" assistant, as in the API. */
  role: string;
  active: boolean;
  /** Epoch ms, so the API's zoneless strings and DB timestamps compare the same way. */
  startDate: number | null;
  /** Epoch ms; for an inactive stint the day he left, for an active one the contract end. */
  endDate: number | null;
  club: TeamSummary;
  personCode: string;
  /** Already formatted for display ("Nikola Kalinic"). */
  name: string;
  jerseyNumber: string | null;
  position: Position | null;
  country: string | null;
  heightCm: number | null;
  weightKg: number | null;
  /** "1999-09-17T00:00:00", the form the API uses. */
  birthDate: string | null;
  imageUrl: string | null;
};

/**
 * Everything the site is built from, cached as ONE entry. No raw box score
 * lines: per-player totals and squads stay ~the same size all season, while
 * lines would grow past Next's 2 MB cache limit. Per-game data lives in the
 * per-player cache (`getPlayerGamesFromDb`).
 */
export type SeasonData = {
  clubs: TeamSummary[];
  roster: RosterEntry[];
  schedule: ScheduledGame[];
  /** One row per (player, club) with box score lines. */
  totals: SeasonTotals[];
  /** One row per club with box score lines, for "missed last game". */
  squads: TeamSquad[];
};

/** One side of a game on the game page. */
export type GameSide = {
  team: TeamSummary;
  /** Final score, overtime included; 0 before the game. */
  score: number;
  /** Points per period (quarters, then overtimes); empty before the game. */
  partials: number[];
};

/**
 * One game with everything the game page shows, cached per game. `players`
 * is empty until the box score is stored.
 */
export type GameDetail = {
  gameCode: number;
  round: number;
  phase: string;
  /** ISO date (UTC). */
  date: string;
  played: boolean;
  venue: string | null;
  audience: number | null;
  /** Arena capacity, null if unknown. */
  capacity: number | null;
  /** "Name Surname", in API order; empty until the league publishes them. */
  referees: string[];
  home: GameSide;
  away: GameSide;
  players: GamePlayerLine[];
};
