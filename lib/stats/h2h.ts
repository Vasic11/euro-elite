/**
 * Head-to-head record of two clubs: past seasons (`history_games`, loaded once
 * by `npm run db:backfill-history`) plus this season's schedule. Pure, tested
 * in h2h.test.ts.
 */
import type { ScheduledGame } from "./aggregate";
import { seasonMeetings } from "./gameCenter";

export type FinalFourStage = "final" | "semifinal" | "third";

/** One past game as it comes from `history_games`, codes as the API sent them. */
export type HistoryGame = {
  season: string;
  gameCode: number;
  phase: string;
  stage: FinalFourStage | null;
  /** ISO date (UTC). */
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
};

/** What the history cache keeps for one pair of current clubs. */
export type PairHistory = {
  /** Wins by club code. */
  wins: Record<string, number>;
  total: number;
  /** Season of the first meeting ("E2001"). */
  firstSeason: string;
  /** The latest meetings, newest first, at most `RECENT_LIMIT`. */
  recent: HistoryGame[];
};

/** Every pair of current clubs that has met before, by `pairKey`. */
export type HistoryByPair = Record<string, PairHistory>;

/** One meeting on the game page. `thisSeason` games link to their page. */
export type Meeting = HistoryGame & { thisSeason: boolean };

export type HeadToHead = {
  home: { code: string; wins: number };
  away: { code: string; wins: number };
  /** Played meetings, the current game never included. */
  total: number;
  /** Season of the first meeting; null when they never met. */
  firstSeason: string | null;
  recent: Meeting[];
  /** Other meetings of this season not played yet, by date. */
  upcoming: ScheduledGame[];
};

export const RECENT_LIMIT = 10;

/**
 * A club code that the API gave to a different club in some seasons. The code
 * is the club's identity everywhere else (names change with sponsors, codes
 * don't), so this list is the only exception.
 */
type ClubAlias = { code: string; until: string; as: string };

export const CLUB_ALIASES: ClubAlias[] = [
  // Ülkerspor (2001-02 to 2005-06) was its own club, dissolved in 2006;
  // Fenerbahçe took over its code from 2006-07 ("Fenerbahce Ulker").
  { code: "ULK", until: "E2005", as: "ULK-ULKERSPOR" },
];

/** "E2024" -> 2024. */
const year = (season: string) => Number(season.slice(1));

/** The club behind `code` in `season`: the code itself unless an alias says otherwise. */
export function canonicalClub(code: string, season: string): string {
  const alias = CLUB_ALIASES.find(
    (a) => a.code === code && year(season) <= year(a.until),
  );
  return alias ? alias.as : code;
}

/**
 * Every code `history_games` may store for the club `code`: the code itself
 * plus any alias that `canonicalClub` turns into it. Wider than needed is
 * fine (`summarizePair` drops what is not this club), narrower would lose games.
 */
export function historyCodes(code: string): string[] {
  return [code, ...CLUB_ALIASES.filter((a) => a.as === code).map((a) => a.code)];
}

/** The same key for (a, b) and (b, a): "BAR|MAD". */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

const newestFirst = (a: { date: string }, b: { date: string }) =>
  b.date.localeCompare(a.date);

const winnerOf = (g: {
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
}) => (g.homeScore > g.awayScore ? g.home : g.away);

/**
 * Records of every pair among `clubs` (this season's clubs), from past games.
 * Codes are made canonical first, so a game of a club that only shared a code
 * with a current one (Ülkerspor) drops out. This summary, not the ~3 000
 * games, is what gets cached.
 */
export function summarizePairs(
  games: HistoryGame[],
  clubs: Iterable<string>,
  limit = RECENT_LIMIT,
): HistoryByPair {
  const current = new Set(clubs);
  const byPair = new Map<string, HistoryGame[]>();
  for (const raw of games) {
    const g = {
      ...raw,
      home: canonicalClub(raw.home, raw.season),
      away: canonicalClub(raw.away, raw.season),
    };
    if (g.home === g.away || !current.has(g.home) || !current.has(g.away)) continue;
    const key = pairKey(g.home, g.away);
    const list = byPair.get(key);
    if (list) list.push(g);
    else byPair.set(key, [g]);
  }

  const result: HistoryByPair = {};
  for (const [key, list] of byPair) {
    const [a, b] = key.split("|");
    const wins: Record<string, number> = { [a]: 0, [b]: 0 };
    for (const g of list) wins[winnerOf(g)] += 1;
    const sorted = list.toSorted(newestFirst);
    result[key] = {
      wins,
      total: list.length,
      firstSeason: sorted.at(-1)!.season,
      recent: sorted.slice(0, limit),
    };
  }
  return result;
}

/**
 * The record of one pair from past games of (possibly) those two clubs, by
 * the same rules as `summarizePairs` (so a game of Ülkerspor is not
 * Fenerbahçe's); null when they never met.
 */
export function summarizePair(
  games: HistoryGame[],
  a: string,
  b: string,
  limit = RECENT_LIMIT,
): PairHistory | null {
  return summarizePairs(games, [a, b], limit)[pairKey(a, b)] ?? null;
}

/**
 * The record shown for one game: the pair's history plus this season's other
 * played meetings, never the game itself, so the numbers mean the same before
 * and after it is played.
 */
export function mergeHeadToHead({
  history,
  schedule,
  home,
  away,
  gameCode,
  season,
  limit = RECENT_LIMIT,
}: {
  history: PairHistory | undefined;
  schedule: ScheduledGame[];
  home: string;
  away: string;
  gameCode: number;
  /** The current season code (SEASON_CODE). */
  season: string;
  limit?: number;
}): HeadToHead {
  const others = seasonMeetings(home, away, schedule, gameCode);
  const thisSeason: Meeting[] = others
    .filter((g) => g.played)
    .map((g) => ({
      season,
      gameCode: g.gameCode,
      phase: g.phase,
      stage: null,
      date: g.date,
      home: g.home.code,
      away: g.away.code,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
      thisSeason: true,
    }));

  const winsOf = (code: string) =>
    (history?.wins[code] ?? 0) + thisSeason.filter((g) => winnerOf(g) === code).length;

  return {
    home: { code: home, wins: winsOf(home) },
    away: { code: away, wins: winsOf(away) },
    total: (history?.total ?? 0) + thisSeason.length,
    firstSeason: history?.firstSeason ?? (thisSeason.length > 0 ? season : null),
    recent: [
      ...thisSeason,
      ...(history?.recent ?? []).map((g) => ({ ...g, thisSeason: false })),
    ]
      .toSorted(newestFirst)
      .slice(0, limit),
    upcoming: others.filter((g) => !g.played),
  };
}

const PHASES: Record<string, string> = {
  RS: "Regular season",
  TS: "Top 16",
  PI: "Play-in",
  PO: "Playoffs",
  FF: "Final Four",
};

const STAGES: Record<FinalFourStage, string> = {
  final: "Final",
  semifinal: "Semifinal",
  third: "3rd place",
};

/** "Playoffs", "Final Four · Final"; an unknown code is shown as it is. */
export function phaseLabel(phase: string, stage: FinalFourStage | null): string {
  const name = PHASES[phase] ?? phase;
  return phase === "FF" && stage ? `${name} · ${STAGES[stage]}` : name;
}
