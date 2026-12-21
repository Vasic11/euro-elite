/**
 * The home page's sense of "where are we in the season": which round is
 * current, how far the season has come, and which game to feature right now.
 * Everything here takes `now` as an argument, because the home page is static
 * (ISR without expiry): the browser runs the same functions with its own clock
 * (`useClock`), so the page changes state at the right minute without a new
 * render. Dates are Belgrade days, like every other page (`DISPLAY_TIME_ZONE`).
 * Pure functions, no API, DB or React.
 */
import { dayKey, formatDayLabel, formatTime, ordinal } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";
import { daysUntil, relativeDayLabel } from "./gameView";
import { isLiveAt } from "./live";
import { roundLabel } from "./rounds";
import { REGULAR_SEASON, type Result, type StandingRow, recentForm } from "./standings";

const HOUR = 3_600_000;

/** A round "starts soon" when its first game is less than this away. */
export const SOON_MS = 24 * HOUR;

/**
 * Regular-season rounds when the schedule has none yet (it always has, once
 * the league publishes it: then the count comes from the data).
 */
export const DEFAULT_REGULAR_ROUNDS = 38;

/**
 * The phases after the regular season, in order. The league adds their games
 * to the schedule only when the pairs are known, so the list itself is a
 * constant; each phase fills from the schedule once its games are there.
 */
export const POST_SEASON_PHASES = [
  { phase: "PI", label: "Play-in", short: "Play-in" },
  { phase: "PO", label: "Playoffs", short: "Playoffs" },
  { phase: "FF", label: "Final Four", short: "F4" },
] as const;

/** One round of the schedule, reduced to what the clock needs. */
export type RoundSummary = {
  round: number;
  phase: string;
  games: number;
  played: number;
  /** ISO tip-off of the round's first game. */
  first: string;
};

/** Every round of the schedule, lowest first. */
export function roundSummaries(schedule: ScheduledGame[]): RoundSummary[] {
  const byRound = new Map<number, RoundSummary>();
  for (const g of schedule) {
    const r = byRound.get(g.round);
    if (!r) {
      byRound.set(g.round, {
        round: g.round,
        phase: g.phase,
        games: 1,
        played: g.played ? 1 : 0,
        first: g.date,
      });
      continue;
    }
    r.games++;
    if (g.played) r.played++;
    if (g.date < r.first) r.first = g.date;
  }
  return [...byRound.values()].toSorted((a, b) => a.round - b.round);
}

const isComplete = (r: RoundSummary) => r.games > 0 && r.played === r.games;

/**
 * The round the home page is about:
 * 1. a round with at least one game played but not all (the highest one, so a
 *    single postponed game never pins an old round);
 * 2. otherwise the next round, if its first game is less than 24 h away;
 * 3. otherwise the last completed round (or the first round before the season).
 * Null for an empty schedule.
 */
export function currentRound(rounds: RoundSummary[], now: number): number | null {
  const inProgress = rounds.filter((r) => r.played > 0 && !isComplete(r));
  if (inProgress.length > 0) return inProgress.at(-1)!.round;

  const lastComplete = rounds.filter(isComplete).at(-1) ?? null;
  const next = rounds.find(
    (r) => r.played === 0 && (lastComplete == null || r.round > lastComplete.round),
  );
  if (next && (!lastComplete || Date.parse(next.first) - now < SOON_MS)) {
    return next.round;
  }
  return lastComplete?.round ?? next?.round ?? null;
}

export type ProgressSegment = {
  phase: string;
  label: string;
  /** Shorter label for a phone. */
  short: string;
  /** Share of the phase's games played, 0..1 (0 while its games are not scheduled). */
  fill: number;
};

export type SeasonProgress = {
  /** "Round 17 of 38", "Play-in, round 39"; null for an empty schedule. */
  title: string | null;
  /** "4 of 10 games played" or "Round complete". */
  status: string | null;
  /** "Wed 16 Dec" (Belgrade day) of the next game not yet started, or null. */
  next: string | null;
  segments: ProgressSegment[];
};

/**
 * The season bar: the current round, how many of its games are played, the
 * day of the next game, and one segment per phase (regular season, play-in,
 * playoffs, Final Four). `upcoming` are tip-offs of games not yet played, in
 * any order; only the first one after `now` is used.
 */
export function seasonProgress(
  rounds: RoundSummary[],
  upcoming: string[],
  now: number,
): SeasonProgress {
  const regular = rounds.filter((r) => r.phase === REGULAR_SEASON);
  const regularRounds = regular.length || DEFAULT_REGULAR_ROUNDS;

  const fillOf = (list: RoundSummary[]) => {
    const games = list.reduce((sum, r) => sum + r.games, 0);
    return games === 0 ? 0 : list.reduce((sum, r) => sum + r.played, 0) / games;
  };
  const segments: ProgressSegment[] = [
    {
      phase: REGULAR_SEASON,
      label: "Regular season",
      short: "Regular season",
      fill: fillOf(regular),
    },
    ...POST_SEASON_PHASES.map(({ phase, label, short }) => ({
      phase,
      label,
      short,
      fill: fillOf(rounds.filter((r) => r.phase === phase)),
    })),
  ];

  const nextTip = upcoming
    .filter((iso) => Date.parse(iso) > now)
    .toSorted()
    .at(0);
  const next = nextTip ? formatDayLabel(dayKey(nextTip)) : null;

  const number = currentRound(rounds, now);
  const round = rounds.find((r) => r.round === number);
  if (!round) return { title: null, status: null, next, segments };

  const title =
    round.phase === REGULAR_SEASON
      ? `Round ${round.round} of ${regularRounds}`
      : roundLabel(round.round, round.phase);
  const status = isComplete(round)
    ? "Round complete"
    : `${round.played} of ${round.games} games played`;
  return { title, status, next, segments };
}

/** One side of a featured game, with what the card shows about the club. */
export type FeaturedSide = {
  team: TeamSummary;
  /** Place in the table, null before the first game. */
  rank: number | null;
  wins: number;
  losses: number;
  /** Last 5 results, oldest first. */
  form: Result[];
  /** Current run of wins (0 after a loss). */
  winStreak: number;
};

/** An earlier game between the two clubs this season. */
export type FeaturedMeeting = {
  gameCode: number;
  round: number;
  homeCode: string;
  homeScore: number;
  awayScore: number;
};

/** A game the featured card can show: the schedule row plus both clubs. */
export type FeaturedGame = {
  gameCode: number;
  round: number;
  phase: string;
  date: string;
  played: boolean;
  overtime: boolean;
  homeScore: number;
  awayScore: number;
  home: FeaturedSide;
  away: FeaturedSide;
  /** Played games between the two clubs this season, oldest first (never this one). */
  meetings: FeaturedMeeting[];
};

function side(team: TeamSummary, standings: StandingRow[]): FeaturedSide {
  const index = standings.findIndex((r) => r.team.code === team.code);
  const row = standings[index];
  return {
    team,
    rank: row && row.played > 0 ? index + 1 : null,
    wins: row?.wins ?? 0,
    losses: row?.losses ?? 0,
    form: row ? recentForm(row.lastTen, 5) : [],
    winStreak: row?.streak?.result === "W" ? row.streak.count : 0,
  };
}

/** A schedule row as a `FeaturedGame`: places and form from `standings` (in table order). */
export function toFeaturedGame(
  game: ScheduledGame,
  schedule: ScheduledGame[],
  standings: StandingRow[],
): FeaturedGame {
  const pair = new Set([game.home.code, game.away.code]);
  const meetings = schedule
    .filter(
      (g) =>
        g.played &&
        g.gameCode !== game.gameCode &&
        pair.has(g.home.code) &&
        pair.has(g.away.code) &&
        g.home.code !== g.away.code,
    )
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({
      gameCode: g.gameCode,
      round: g.round,
      homeCode: g.home.code,
      homeScore: g.homeScore,
      awayScore: g.awayScore,
    }));
  return {
    gameCode: game.gameCode,
    round: game.round,
    phase: game.phase,
    date: game.date,
    played: game.played,
    overtime: game.overtime,
    homeScore: game.homeScore,
    awayScore: game.awayScore,
    home: side(game.home, standings),
    away: side(game.away, standings),
    meetings,
  };
}

/**
 * Unplayed games the browser may feature before the next render: every
 * unplayed game of the three lowest rounds that still have one (a postponed
 * game, the round in progress, the next round). A sync that plays a game
 * changes rows and renders the page again, so three rounds are always enough.
 */
export function featuredCandidates(
  schedule: ScheduledGame[],
  standings: StandingRow[],
): FeaturedGame[] {
  const unplayed = schedule.filter((g) => !g.played);
  const rounds = [...new Set(unplayed.map((g) => g.round))]
    .toSorted((a, b) => a - b)
    .slice(0, 3);
  return unplayed
    .filter((g) => rounds.includes(g.round))
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.gameCode - b.gameCode)
    .map((g) => toFeaturedGame(g, schedule, standings));
}

/** Sum of both places; a club without a place counts as last (99). */
export function rankSum(game: Pick<FeaturedGame, "home" | "away">): number {
  return (game.home.rank ?? 99) + (game.away.rank ?? 99);
}

/**
 * "Game of the round": the played game with the best-placed pair (smallest
 * sum of places), on a tie the closest one, then the lower game code.
 */
export function gameOfTheRound(games: FeaturedGame[]): FeaturedGame | null {
  const played = games.filter((g) => g.played);
  const margin = (g: FeaturedGame) => Math.abs(g.homeScore - g.awayScore);
  return (
    played.toSorted(
      (a, b) =>
        rankSum(a) - rankSum(b) || margin(a) - margin(b) || a.gameCode - b.gameCode,
    )[0] ?? null
  );
}

/** Best-placed pair first, then the earlier tip-off, then the lower game code. */
const byInterest = (a: FeaturedGame, b: FeaturedGame) =>
  rankSum(a) - rankSum(b) || a.date.localeCompare(b.date) || a.gameCode - b.gameCode;

export type Featured =
  | { kind: "live"; game: FeaturedGame; moreLive: number }
  | { kind: "upcoming"; game: FeaturedGame }
  | { kind: "final"; game: FeaturedGame };

/**
 * Which game the home page features at `now`:
 * a) a game in progress (best-placed pair still running, else the best-placed
 *    one; the other running games are counted as "+N more");
 * b) else, when the current round is under way or starts within 24 h, its next
 *    game not yet started, best-placed pair first;
 * c) else the game of the last completed round (`gameOfRound`).
 * Null when there is nothing to show (empty schedule). `finished` = games the
 * live data already shows as ended or final: still live by the clock until
 * the sync stores them, but never featured over a running game and never
 * counted in "+N more live".
 */
export function pickFeatured(
  {
    rounds,
    candidates,
    gameOfRound,
  }: {
    rounds: RoundSummary[];
    candidates: FeaturedGame[];
    gameOfRound: FeaturedGame | null;
  },
  now: number,
  finished: ReadonlySet<number> = new Set(),
): Featured | null {
  const live = candidates.filter((g) => isLiveAt(g, now)).toSorted(byInterest);
  if (live.length > 0) {
    // A game the live data shows as over gives way to one still running.
    const running = live.filter((g) => !finished.has(g.gameCode));
    const game = running[0] ?? live[0];
    const moreLive = running.filter((g) => g !== game).length;
    return { kind: "live", game, moreLive };
  }

  const current = currentRound(rounds, now);
  const round = rounds.find((r) => r.round === current);
  if (round && !isComplete(round)) {
    const next = candidates
      .filter((g) => g.round === round.round && !g.played && Date.parse(g.date) > now)
      .toSorted(byInterest)[0];
    if (next) return { kind: "upcoming", game: next };
  }

  return gameOfRound ? { kind: "final", game: gameOfRound } : null;
}

/** "Thu 17 Dec" and "20:30" of a tip-off, in Belgrade time like every other page. */
export function tipOff(iso: string): { day: string; time: string } {
  return { day: formatDayLabel(dayKey(iso)), time: formatTime(iso) };
}

/**
 * Time to tip-off: "in 45 min", "in 20 h" under a day, then "Tomorrow" /
 * "in 3 days" by Belgrade calendar day; "Starting now" once it is due.
 */
export function countdownLabel(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return "Starting now";
  if (ms < HOUR) return `in ${Math.max(1, Math.floor(ms / 60_000))} min`;
  if (ms < SOON_MS) return `in ${Math.floor(ms / HOUR)} h`;
  return relativeDayLabel(daysUntil(iso, new Date(now))) ?? "Starting now";
}

/**
 * One line about this season's earlier meetings, from the home club's side:
 * "First meeting this season", "Real won 85–78 in round 4", or
 * "1–1 this season" for more than one.
 */
export function meetingsLine(game: FeaturedGame): string {
  const { meetings } = game;
  if (meetings.length === 0) return "First meeting this season";
  const winner = (m: FeaturedMeeting) => {
    const homeWon = m.homeScore > m.awayScore;
    return (m.homeCode === game.home.team.code) === homeWon ? "home" : "away";
  };
  if (meetings.length === 1) {
    const m = meetings[0];
    const team = winner(m) === "home" ? game.home.team : game.away.team;
    const high = Math.max(m.homeScore, m.awayScore);
    const low = Math.min(m.homeScore, m.awayScore);
    return `${team.shortName} won ${high}–${low} in round ${m.round}`;
  }
  const homeWins = meetings.filter((m) => winner(m) === "home").length;
  return `${homeWins}–${meetings.length - homeWins} this season`;
}

/**
 * Rivalries the featured card calls a derby, by club code. The club codes
 * stay the same when sponsors rename a club.
 */
export const DERBIES: [string, string][] = [
  ["OLY", "PAN"], // Olympiacos – Panathinaikos
  ["RED", "PAR"], // Crvena Zvezda – Partizan
  ["MAD", "BAR"], // Real Madrid – Barcelona
  ["ULK", "IST"], // Fenerbahce – Anadolu Efes
  ["TEL", "HTA"], // Maccabi – Hapoel Tel Aviv
];

/** A run of wins this long or longer is worth naming. */
export const STREAK_MIN = 5;

/**
 * Why this game is featured, the first that holds: "Derby", "Top-4 clash"
 * (both clubs in the top 4), "W9 streak" (the longer run of at least 5 wins),
 * else the two places, better first ("1st vs 9th"). Null before the table has
 * places.
 */
export function featuredReason(game: Pick<FeaturedGame, "home" | "away">): string | null {
  const codes = [game.home.team.code, game.away.team.code];
  if (DERBIES.some((pair) => pair.every((code) => codes.includes(code)))) return "Derby";

  const ranks = [game.home.rank, game.away.rank];
  if (ranks.every((r) => r != null && r <= 4)) return "Top-4 clash";

  const streak = Math.max(game.home.winStreak, game.away.winStreak);
  if (streak >= STREAK_MIN) return `W${streak} streak`;

  if (ranks.some((r) => r == null)) return null;
  const [better, worse] = (ranks as number[]).toSorted((a, b) => a - b);
  return `${ordinal(better)} vs ${ordinal(worse)}`;
}
