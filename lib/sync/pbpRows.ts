/**
 * Play-by-play of one game → database rows, plus the rule for which games the
 * sync fetches. Pure: no fetch, no DB, tested in pbpRows.test.ts.
 */
import type {
  GamePbpRow,
  PersonRow,
  PlayerGamePeriodRow,
  ShotRow,
} from "@/lib/db/schema";
import type { PlayByPlayDto, PointsDto } from "@/lib/euroleague/schemas";
import { type BoxRow, checkGame, startersOf } from "@/lib/stats/pbp/check";
import { encodePlays, PBP_FORMAT } from "@/lib/stats/pbp/encode";
import { courtStints } from "@/lib/stats/pbp/lineups";
import { parsePersonCode, parsePlays, type Side } from "@/lib/stats/pbp/parse";
import { playerPeriods } from "@/lib/stats/pbp/periods";
import { parseShots } from "@/lib/stats/pbp/shots";

/**
 * The league corrects stats after the game, so every game is fetched once more
 * this long after tip-off (about 12 h after the buzzer).
 */
export const PBP_REFRESH_MS = 14 * 60 * 60 * 1000;

export type PbpGame = {
  gameCode: number;
  round: number;
  utcDate: Date;
  played: boolean;
  homeClubCode: string;
  awayClubCode: string;
  homeScore: number;
  awayScore: number;
  boxScoreSyncedAt: Date | null;
  /** `game_pbp.synced_at`; null = not stored yet. */
  pbpSyncedAt: Date | null;
};

/**
 * Games to fetch now: played, with a box score (the lineups start from its
 * starters). Missing ones first, newest first, then those due for their one
 * refresh. The refresh needs no flag of its own: once it is done, `synced_at`
 * is past the 14 h mark and the game no longer matches.
 */
export function gamesNeedingPbp<T extends PbpGame>(
  games: T[],
  now: Date,
  { limit, refresh }: { limit: number; refresh: boolean },
): T[] {
  const ready = games
    .filter((g) => g.played && g.boxScoreSyncedAt !== null)
    .sort((a, b) => b.utcDate.getTime() - a.utcDate.getTime());
  const missing = ready.filter((g) => g.pbpSyncedAt === null);
  const due = ready.filter((g) => {
    const refreshAt = g.utcDate.getTime() + PBP_REFRESH_MS;
    return (
      g.pbpSyncedAt !== null &&
      g.pbpSyncedAt.getTime() < refreshAt &&
      now.getTime() >= refreshAt
    );
  });
  return [...missing, ...(refresh ? due : [])].slice(0, limit);
}

export type PbpRows = {
  /** Players missing from the box score, so the foreign keys hold. */
  people: PersonRow[];
  pbp: Omit<GamePbpRow, "syncedAt">;
  shots: ShotRow[];
  periods: PlayerGamePeriodRow[];
  /** Differences that do not stop the write, for the log. */
  issues: string[];
};

/** Names from the plays, by person code. */
function playerNames(dto: PlayByPlayDto): Map<string, string> {
  const lists = [
    dto.FirstQuarter,
    dto.SecondQuarter,
    dto.ThirdQuarter,
    dto.ForthQuarter,
    dto.ExtraTime,
  ];
  const names = new Map<string, string>();
  for (const play of lists.flatMap((list) => list ?? [])) {
    const code = parsePersonCode(play.PLAYER_ID);
    const name = play.PLAYER?.trim();
    if (code && name) names.set(code, name);
  }
  return names;
}

/**
 * The rows of one game, or why it must not be stored: unfinished, a wrong
 * score, other clubs, no shots, or a player we know nothing about. Lineups
 * that do not add up are stored with `lineupsOk: false`, baskets listed out of
 * order (final score right) with `flowOk: false` in `events`.
 */
export function pbpRows(
  seasonCode: string,
  game: PbpGame,
  data: { plays: PlayByPlayDto | null; points: PointsDto | null; box: BoxRow[] },
): PbpRows | { rejected: string[] } {
  const { plays: dto, points, box } = data;
  if (!dto || !points) return { rejected: ["empty response"] };

  const parsed = parsePlays(dto);
  // Club codes below come from our schedule, so a mismatch would give one
  // club's plays to the other.
  if (parsed.homeClub !== game.homeClubCode || parsed.awayClub !== game.awayClubCode) {
    return {
      rejected: [
        `clubs ${parsed.homeClub}-${parsed.awayClub}, expected ${game.homeClubCode}-${game.awayClubCode}`,
      ],
    };
  }

  const stints = courtStints(parsed.plays, startersOf(box));
  const shots = parseShots(points, parsed.plays);
  const check = checkGame({
    game: parsed,
    stints,
    shots,
    box,
    finalScore: { home: game.homeScore, away: game.awayScore },
  });
  if (!check.complete || !check.scoreOk) return { rejected: check.issues };
  // Would delete the stored shots on a refresh.
  if (shots.shots.length === 0) return { rejected: ["no shots"] };

  const base = { seasonCode, gameCode: game.gameCode };
  const clubOf = (side: Side) => (side === 0 ? game.homeClubCode : game.awayClubCode);
  const periodRows = playerPeriods(parsed.plays, stints).map(
    ({ person, side, ...line }): PlayerGamePeriodRow => ({
      ...base,
      ...line,
      personCode: person,
      clubCode: clubOf(side),
    }),
  );
  const shotRows = shots.shots.map(({ person, side, ...shot }): ShotRow => ({
    ...base,
    ...shot,
    personCode: person,
    clubCode: clubOf(side),
  }));

  const inBox = new Set(box.map((row) => row.personCode));
  const names = playerNames(dto);
  const people: PersonRow[] = [];
  for (const code of new Set([...periodRows, ...shotRows].map((r) => r.personCode))) {
    if (inBox.has(code)) continue;
    const name = names.get(code);
    if (!name) return { rejected: [`unknown player ${code} without a name`] };
    people.push({ code, name });
  }

  return {
    people,
    pbp: {
      ...base,
      format: PBP_FORMAT,
      events: encodePlays(parsed.plays, check.flowOk),
      lineupsOk: check.lineupsOk,
    },
    shots: shotRows,
    periods: periodRows,
    issues: check.issues,
  };
}
