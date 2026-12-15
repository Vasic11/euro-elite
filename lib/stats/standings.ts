import type { TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";

export type Result = "W" | "L";
export type WinLoss = { wins: number; losses: number };
/** The current run of wins or losses: W9 = nine wins in a row. */
export type Streak = { result: Result; count: number };

export type StandingRow = {
  team: TeamSummary;
  played: number;
  wins: number;
  losses: number;
  /** Points without overtime, as in the official table. */
  pointsFor: number;
  pointsAgainst: number;
  home: WinLoss;
  away: WinLoss;
  /** Record in games that went to overtime. */
  overtime: WinLoss;
  /** Last 10 results, oldest first. */
  lastTen: Result[];
  /** Run of the latest results, from every played game; null before the first. */
  streak: Streak | null;
  /** Places gained (+) or lost (-) since the previous round; null before round 2. */
  change: number | null;
};

/** Internal row: the sum of PTS+/PTS- quotients is the last official tiebreak. */
type Tally = Omit<StandingRow, "change"> & { quotients: number };

/**
 * Points after four quarters. The official standings and every tiebreak
 * ignore overtime points; without partials we can only use the final score.
 */
export function regulationPoints(partials: number[] | null, final: number): number {
  return partials && partials.length >= 4
    ? partials.slice(0, 4).reduce((sum, p) => sum + p, 0)
    : final;
}

/** `ScheduledGame.phase` of regular season games. */
export const REGULAR_SEASON = "RS";

/**
 * The regular season table, ordered like the official EuroLeague one.
 * `change` compares with the table before the latest played round.
 */
export function computeStandings(schedule: ScheduledGame[]): StandingRow[] {
  // Only the regular season: play-in, playoff and Final Four games never count.
  const games = schedule.filter((g) => g.phase === REGULAR_SEASON);
  const played = games
    .filter((g) => g.played)
    .toSorted((a, b) => a.date.localeCompare(b.date));
  const current = rankTable(games, played);

  const latestRound = Math.max(...played.map((g) => g.round));
  const before = played.filter((g) => g.round < latestRound);
  const previousRank =
    before.length > 0
      ? new Map(rankTable(games, before).map((row, i) => [row.team.code, i + 1]))
      : null;

  return current.map((tally, i): StandingRow => ({
    ...tally,
    change: previousRank ? previousRank.get(tally.team.code)! - (i + 1) : null,
  }));
}

/** Totals of every club in the schedule (also those without a game yet), ranked. */
function rankTable(schedule: ScheduledGame[], played: ScheduledGame[]): Tally[] {
  const rows = tally(schedule, played);
  const byWins = Map.groupBy(rows, (r) => r.wins);
  return [...byWins.keys()]
    .sort((a, b) => b - a)
    .flatMap((wins) => breakTie(byWins.get(wins)!, played));
}

export type Venue = "home" | "away";

/**
 * Only home (or away) regular season games of every club: wins, then point
 * difference, then points scored. Not an official table (the league has no
 * tiebreak for it), so no head-to-head and no change of place.
 */
export function venueTable(schedule: ScheduledGame[], venue: Venue): StandingRow[] {
  const games = schedule.filter((g) => g.phase === REGULAR_SEASON);
  const played = games
    .filter((g) => g.played)
    .toSorted((a, b) => a.date.localeCompare(b.date));
  return tally(games, played, venue)
    .toSorted(
      (a, b) =>
        b.wins - a.wins ||
        b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
        b.pointsFor - a.pointsFor ||
        a.team.shortName.localeCompare(b.team.shortName),
    )
    .map((row): StandingRow => ({ ...row, change: null }));
}

/**
 * Every club in the schedule with its totals from `played` (oldest first).
 * With `venue`, only that side of each game counts.
 */
function tally(
  schedule: ScheduledGame[],
  played: ScheduledGame[],
  venue?: Venue,
): Tally[] {
  const rows = new Map<string, Tally>();
  const row = (team: TeamSummary) => {
    let existing = rows.get(team.code);
    if (!existing) {
      existing = {
        team,
        played: 0,
        wins: 0,
        losses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        home: { wins: 0, losses: 0 },
        away: { wins: 0, losses: 0 },
        overtime: { wins: 0, losses: 0 },
        lastTen: [],
        streak: null,
        quotients: 0,
      };
      rows.set(team.code, existing);
    }
    return existing;
  };
  for (const g of schedule) {
    row(g.home);
    row(g.away);
  }

  for (const g of played) {
    const homeWon = g.homeScore > g.awayScore;
    const sides = [
      {
        r: row(g.home),
        won: homeWon,
        pf: g.homeRegulation,
        pa: g.awayRegulation,
        venue: "home",
      },
      {
        r: row(g.away),
        won: !homeWon,
        pf: g.awayRegulation,
        pa: g.homeRegulation,
        venue: "away",
      },
    ] as const;
    for (const { r, won, pf, pa, venue: side } of sides) {
      if (venue && side !== venue) continue;
      const key = won ? "wins" : "losses";
      r.played++;
      r[key]++;
      r[side][key]++;
      if (g.overtime) r.overtime[key]++;
      r.pointsFor += pf;
      r.pointsAgainst += pa;
      r.quotients += pa > 0 ? pf / pa : 0;
      const result: Result = won ? "W" : "L";
      r.lastTen = [...r.lastTen, result].slice(-10);
      r.streak =
        r.streak?.result === result
          ? { result, count: r.streak.count + 1 }
          : { result, count: 1 };
    }
  }
  return [...rows.values()];
}

/**
 * Orders clubs with the same number of wins (EuroLeague Bylaws):
 * 1-2. head-to-head wins, then head-to-head point difference, among all tied
 *      clubs, but only once every game between them is played (each pair
 *      meets twice). Until then the official table skips it; checked against
 *      the official standings of every round of 2025-26 and 2026-27.
 *      If that splits the group only partly, each part that is still tied
 *      starts the whole procedure again with its own games.
 * 3-5. point difference, points scored, sum of PTS+/PTS- quotients.
 */
function breakTie(group: Tally[], played: ScheduledGame[]): Tally[] {
  if (group.length < 2) return group;

  const codes = new Set(group.map((r) => r.team.code));
  const mutual = played.filter((g) => codes.has(g.home.code) && codes.has(g.away.code));

  if (mutual.length === group.length * (group.length - 1)) {
    const mini = new Map(group.map((r) => [r.team.code, { wins: 0, diff: 0 }]));
    for (const g of mutual) {
      const diff = g.homeRegulation - g.awayRegulation;
      mini.get(g.home.code)!.diff += diff;
      mini.get(g.away.code)!.diff -= diff;
      mini.get(g.homeScore > g.awayScore ? g.home.code : g.away.code)!.wins++;
    }
    const keyOf = (r: Tally) => {
      const m = mini.get(r.team.code)!;
      return `${m.wins}:${m.diff}`;
    };
    const tiers = Map.groupBy(
      group.toSorted((a, b) => {
        const ma = mini.get(a.team.code)!;
        const mb = mini.get(b.team.code)!;
        return mb.wins - ma.wins || mb.diff - ma.diff;
      }),
      keyOf,
    );
    if (tiers.size > 1) {
      return [...tiers.values()].flatMap((tier) => breakTie(tier, played));
    }
  }

  return group.toSorted(
    (a, b) =>
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      b.pointsFor - a.pointsFor ||
      b.quotients - a.quotients ||
      a.team.shortName.localeCompare(b.team.shortName),
  );
}

/** Winning percentage, three decimals for every row: ".800", "1.000", ".000". */
export function formatPct(row: Pick<StandingRow, "wins" | "played">): string {
  if (row.played === 0) return ".000";
  const pct = (row.wins / row.played).toFixed(3);
  return pct.startsWith("0") ? pct.slice(1) : pct;
}

/** "W9", "L2"; an en dash before the first game. */
export function formatStreak(streak: Streak | null): string {
  return streak ? `${streak.result}${streak.count}` : "–";
}

/** "5-2" */
export function formatRecord({ wins, losses }: WinLoss): string {
  return `${wins}-${losses}`;
}

/** Utakmice jednog tima: odigrane (najnovije prve) i naredne (najbliže prve). */
export function teamGames(teamCode: string, games: ScheduledGame[]) {
  const mine = games.filter((g) => g.home.code === teamCode || g.away.code === teamCode);
  return {
    results: mine
      .filter((g) => g.played)
      .toSorted((a, b) => b.date.localeCompare(a.date)),
    upcoming: mine
      .filter((g) => !g.played)
      .toSorted((a, b) => a.date.localeCompare(b.date)),
  };
}

/** Sve utakmice prvog kola koje još nije odigrano (ili se trenutno igra). */
export function nextRound(games: ScheduledGame[]): ScheduledGame[] {
  const upcoming = games.filter((g) => !g.played);
  if (upcoming.length === 0) return [];
  const round = Math.min(...upcoming.map((g) => g.round));
  return games
    .filter((g) => g.round === round)
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

/**
 * The last `count` results, oldest first, so the newest is on the right when
 * shown left to right. `lastTen` is already oldest first.
 */
export function recentForm(lastTen: Result[], count = 5): Result[] {
  return lastTen.slice(-count);
}

/** Mesto na tabeli po kodu tima (1 = prvo mesto), za prikaz "(6)" pored imena. */
export function rankMap(rows: StandingRow[]): Map<string, number> {
  return new Map(rows.map((row, i) => [row.team.code, i + 1]));
}
