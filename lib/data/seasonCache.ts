/**
 * The compact form of `SeasonData` that goes into the season cache entry.
 *
 * Why: on Vercel every read of a cache entry costs one unit per 8 KB, and every
 * page render reads the season entry. In the full form each game repeats both
 * clubs' names and crest URLs and each roster entry its club, and every row
 * repeats every key. Here clubs are stored once and referenced by code, and
 * the long lists are tables (keys once, then rows of values): ~513 KB -> ~160 KB.
 *
 * `expandSeason(compactSeason(x))` gives back exactly `x` (tested), so pages
 * and components keep working with `SeasonData` and never see this form.
 */
import type { TeamSummary } from "@/lib/euroleague/types";

import type {
  RosterEntry,
  ScheduledGame,
  SeasonData,
  SeasonTotals,
  TeamSquad,
} from "./types";

/**
 * Rows of `T` with the keys written once: `columns[i]` names `row[i]`.
 * `{ columns: ["a", "b"], rows: [[1, 2]] }` is `[{ a: 1, b: 2 }]`.
 */
export type Table<T> = { columns: readonly (keyof T & string)[]; rows: unknown[][] };

/** A game with its clubs by code (the clubs themselves are in `clubs`). */
export type CompactGame = Omit<ScheduledGame, "home" | "away"> & {
  homeCode: string;
  awayCode: string;
};

/** A roster entry with its club by code. */
export type CompactRosterEntry = Omit<RosterEntry, "club"> & { clubCode: string };

export type CompactSeason = {
  /** `SeasonData.clubs` as it is: this season's clubs. */
  clubs: TeamSummary[];
  /**
   * Clubs the schedule or roster refer to that are not in `clubs` (normally
   * none), kept so that such a game or entry never silently loses its club.
   */
  extraClubs: TeamSummary[];
  roster: Table<CompactRosterEntry>;
  schedule: Table<CompactGame>;
  totals: Table<SeasonTotals>;
  squads: TeamSquad[];
};

/**
 * Every key of `T` exactly once, checked by the compiler: a field added to the
 * type but not here is a type error, so it can never be dropped from the cache.
 */
function columnsOf<T>() {
  return <const C extends readonly (keyof T & string)[]>(
    columns: C &
      ([Exclude<keyof T, C[number]>] extends [never]
        ? unknown
        : { missingColumns: Exclude<keyof T, C[number]> }),
  ): C => columns;
}

const GAME_COLUMNS = columnsOf<CompactGame>()([
  "gameCode",
  "round",
  "phase",
  "date",
  "played",
  "homeCode",
  "awayCode",
  "homeScore",
  "awayScore",
  "homeRegulation",
  "awayRegulation",
  "overtime",
]);

const ROSTER_COLUMNS = columnsOf<CompactRosterEntry>()([
  "role",
  "active",
  "startDate",
  "endDate",
  "clubCode",
  "personCode",
  "name",
  "jerseyNumber",
  "position",
  "country",
  "heightCm",
  "weightKg",
  "birthDate",
  "imageUrl",
]);

const TOTALS_COLUMNS = columnsOf<SeasonTotals>()([
  "playerCode",
  "teamCode",
  "squadGames",
  "games",
  "lastSquadDate",
  "seconds",
  "points",
  "twoMade",
  "twoAttempted",
  "threeMade",
  "threeAttempted",
  "ftMade",
  "ftAttempted",
  "rebounds",
  "assists",
  "steals",
  "blocks",
  "turnovers",
  "pir",
  "starts",
  "offRebounds",
  "defRebounds",
  "blocksAgainst",
  "foulsCommitted",
  "foulsDrawn",
  "plusMinus",
]);

export function toTable<T>(items: readonly T[], columns: Table<T>["columns"]): Table<T> {
  return { columns, rows: items.map((item) => columns.map((c) => item[c])) };
}

export function fromTable<T>({ columns, rows }: Table<T>): T[] {
  return rows.map((row) => Object.fromEntries(columns.map((c, i) => [c, row[i]])) as T);
}

const sameClub = (a: TeamSummary, b: TeamSummary) =>
  a.code === b.code &&
  a.name === b.name &&
  a.shortName === b.shortName &&
  a.crestUrl === b.crestUrl;

export function compactSeason(season: SeasonData): CompactSeason {
  const known = new Map(season.clubs.map((c) => [c.code, c]));
  const extra = new Map<string, TeamSummary>();

  /** The club's code, after checking that one code always means the same club. */
  const codeOf = (club: TeamSummary): string => {
    const stored = known.get(club.code) ?? extra.get(club.code);
    if (!stored) extra.set(club.code, club);
    else if (!sameClub(stored, club)) {
      throw new Error(`Season cache: club ${club.code} appears with different details`);
    }
    return club.code;
  };

  const schedule = season.schedule.map(({ home, away, ...game }): CompactGame => ({
    ...game,
    homeCode: codeOf(home),
    awayCode: codeOf(away),
  }));
  const roster = season.roster.map(({ club, ...entry }): CompactRosterEntry => ({
    ...entry,
    clubCode: codeOf(club),
  }));

  return {
    clubs: season.clubs,
    extraClubs: [...extra.values()],
    roster: toTable(roster, ROSTER_COLUMNS),
    schedule: toTable(schedule, GAME_COLUMNS),
    totals: toTable(season.totals, TOTALS_COLUMNS),
    squads: season.squads,
  };
}

export function expandSeason(compact: CompactSeason): SeasonData {
  const byCode = new Map(
    [...compact.clubs, ...compact.extraClubs].map((c) => [c.code, c]),
  );
  const club = (code: string): TeamSummary => {
    const found = byCode.get(code);
    if (!found) throw new Error(`Season cache: unknown club ${code}`);
    return found;
  };

  return {
    clubs: compact.clubs,
    roster: fromTable(compact.roster).map(({ clubCode, ...entry }): RosterEntry => ({
      ...entry,
      club: club(clubCode),
    })),
    schedule: fromTable(compact.schedule).map(
      ({ homeCode, awayCode, ...game }): ScheduledGame => ({
        ...game,
        home: club(homeCode),
        away: club(awayCode),
      }),
    ),
    totals: fromTable(compact.totals),
    squads: compact.squads,
  };
}
