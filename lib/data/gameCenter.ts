import "server-only";

import type { Player } from "@/lib/euroleague/types";
import {
  type RecentResult,
  recentResults,
  seasonMeetings,
  type TeamLeader,
  teamLeaders,
} from "@/lib/stats/gameCenter";
import {
  leagueRanks,
  TEAM_STATS,
  type TeamStatDef,
  teamSeasonStats,
} from "@/lib/stats/teamSeason";

import { getPlayers } from "./players";
import { getSeason } from "./season";
import type { GameDetail, ScheduledGame } from "./types";

/** One stat of the season comparison: both clubs' value and league rank. */
export type PreviewStat = TeamStatDef & {
  home: { value: number | null; rank: number | null };
  away: { value: number | null; rank: number | null };
};

/** What the preview says about one club. */
export type PreviewSide = {
  leaders: TeamLeader[];
  form: RecentResult[];
  /** Regulars who are out ("Out since") or missed the club's last game. */
  absent: Player[];
};

export type GamePreview = {
  stats: PreviewStat[];
  home: PreviewSide;
  away: PreviewSide;
  /** Other games between the two clubs this season. */
  meetings: ScheduledGame[];
};

/**
 * Everything the overview shows before a game, computed from the season entry
 * that is already cached (schedule, totals, squads, players): no query and no
 * cache entry of its own.
 */
export async function getGamePreview(game: GameDetail): Promise<GamePreview> {
  const [season, players] = await Promise.all([getSeason(), getPlayers()]);
  const homeCode = game.home.team.code;
  const awayCode = game.away.team.code;

  const teams = teamSeasonStats(
    season.clubs,
    season.schedule,
    season.totals,
    season.squads,
  );
  const home = teams.find((t) => t.team.code === homeCode);
  const away = teams.find((t) => t.team.code === awayCode);
  const stats = TEAM_STATS.map((def): PreviewStat => {
    const ranks = leagueRanks(teams, def);
    return {
      ...def,
      home: { value: home?.values[def.key] ?? null, rank: ranks.get(homeCode) ?? null },
      away: { value: away?.values[def.key] ?? null, rank: ranks.get(awayCode) ?? null },
    };
  });

  const side = (code: string): PreviewSide => ({
    leaders: teamLeaders(players, code),
    form: recentResults(code, season.schedule),
    absent: players.filter(
      (p) => p.team.code === code && (p.outSince != null || p.missedLastGame),
    ),
  });

  return {
    stats,
    home: side(homeCode),
    away: side(awayCode),
    meetings: seasonMeetings(homeCode, awayCode, season.schedule, game.gameCode),
  };
}
