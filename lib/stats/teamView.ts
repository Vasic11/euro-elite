/**
 * Display helpers of the club page: a player's line for this club only, the
 * club's games from its own side, transfers in and out, club leaders, the
 * club's season numbers with league ranks, and home/away and opponent splits.
 * They only rearrange numbers the season entry already has. Pure functions,
 * no API, DB or React.
 */
import { dayKey } from "@/lib/euroleague/format";
import type { Player, Position, TeamSummary } from "@/lib/euroleague/types";

import type { PlayerClubTotals, ScheduledGame, TeamSquad } from "./aggregate";
import { shootingPct, type StatMode, type StatRow } from "./boxScore";
import { type CareerStint, careerStints, type Stint } from "./career";
import { minGamesFor } from "./leaders";
import { monthLabel } from "./playerView";

/**
 * The box score columns the season totals carry on top of `PlayerClubTotals`.
 * Summed over games he got on the court, like the rest; `starts` counts those
 * games he started.
 */
export const DETAIL_TOTAL_KEYS = [
  "starts",
  "offRebounds",
  "defRebounds",
  "blocksAgainst",
  "foulsCommitted",
  "foulsDrawn",
  "plusMinus",
] as const;

export type DetailedClubTotals = PlayerClubTotals &
  Record<(typeof DETAIL_TOTAL_KEYS)[number], number>;

/** A league rank: place and how many clubs have a value ("#7 / 20"). */
export type ClubRank = { rank: number; of: number };

// ---------------------------------------------------------------------------
// A player's line for one club

/**
 * Averages or totals of one (player, club) row, in the shape the stat tables
 * use. Percentages come from the summed makes and attempts. Null when he has
 * not got on the court for this club.
 */
export function clubStatRow(t: DetailedClubTotals, mode: StatMode): StatRow | null {
  if (t.games === 0) return null;
  const totals: StatRow["values"] = {
    seconds: t.seconds,
    points: t.points,
    twoMade: t.twoMade,
    twoAttempted: t.twoAttempted,
    threeMade: t.threeMade,
    threeAttempted: t.threeAttempted,
    ftMade: t.ftMade,
    ftAttempted: t.ftAttempted,
    offRebounds: t.offRebounds,
    defRebounds: t.defRebounds,
    rebounds: t.rebounds,
    assists: t.assists,
    steals: t.steals,
    turnovers: t.turnovers,
    blocks: t.blocks,
    blocksAgainst: t.blocksAgainst,
    foulsCommitted: t.foulsCommitted,
    foulsDrawn: t.foulsDrawn,
    plusMinus: t.plusMinus,
    pir: t.pir,
  };
  const values =
    mode === "totals"
      ? totals
      : (Object.fromEntries(
          Object.entries(totals).map(([k, v]) => [k, v / t.games]),
        ) as StatRow["values"]);
  return {
    mode,
    games: t.games,
    starts: t.starts,
    values,
    twoPct: shootingPct(t.twoMade, t.twoAttempted),
    threePct: shootingPct(t.threeMade, t.threeAttempted),
    ftPct: shootingPct(t.ftMade, t.ftAttempted),
  };
}

export type RosterRow = {
  player: Player;
  /** This club only; null if he has not played for it yet. */
  averages: StatRow | null;
  totals: StatRow | null;
};

export type RosterGroup = { position: Position | null; title: string; rows: RosterRow[] };

const POSITION_GROUPS: { position: Position | null; title: string }[] = [
  { position: "Guard", title: "Guards" },
  { position: "Forward", title: "Forwards" },
  { position: "Center", title: "Centers" },
  { position: null, title: "Position not listed" },
];

const jersey = (p: Player) => Number(p.jerseyNumber ?? 999);

/**
 * The club's current players by position (empty groups left out), by jersey
 * number, each with his numbers for this club only: a player who arrived in
 * a transfer counts only his games here.
 */
export function rosterByPosition(
  players: Player[],
  totals: DetailedClubTotals[],
  teamCode: string,
): RosterGroup[] {
  const mine = new Map(
    totals.filter((t) => t.teamCode === teamCode).map((t) => [t.playerCode, t]),
  );
  return POSITION_GROUPS.flatMap(({ position, title }) => {
    const rows = players
      .filter((p) => p.team.code === teamCode && p.position === position)
      .toSorted((a, b) => jersey(a) - jersey(b) || a.name.localeCompare(b.name))
      .map((player): RosterRow => {
        const t = mine.get(player.code);
        return {
          player,
          averages: t ? clubStatRow(t, "averages") : null,
          totals: t ? clubStatRow(t, "totals") : null,
        };
      });
    return rows.length ? [{ position, title, rows }] : [];
  });
}

// ---------------------------------------------------------------------------
// Games from the club's side

export type TeamGameSide = {
  isHome: boolean;
  opponent: TeamSummary;
  teamScore: number;
  opponentScore: number;
  /** Only meaningful for a played game. */
  won: boolean;
};

export function teamSide(game: ScheduledGame, teamCode: string): TeamGameSide {
  const isHome = game.home.code === teamCode;
  const teamScore = isHome ? game.homeScore : game.awayScore;
  const opponentScore = isHome ? game.awayScore : game.homeScore;
  return {
    isHome,
    opponent: isHome ? game.away : game.home,
    teamScore,
    opponentScore,
    won: teamScore > opponentScore,
  };
}

export type GameMonth = { key: string; label: string; games: ScheduledGame[] };

/** Games by month (Belgrade), in the order given ("2026-12" -> "December 2026"). */
export function groupGamesByMonth(games: ScheduledGame[]): GameMonth[] {
  const months = new Map<string, ScheduledGame[]>();
  for (const g of games) {
    const key = dayKey(g.date).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), g]);
  }
  return [...months].map(([key, list]) => ({ key, label: monthLabel(key), games: list }));
}

// ---------------------------------------------------------------------------
// Transfers

/** What the transfer lists need of a roster entry (a subset of `RosterEntry`). */
export type TransferStint = Stint & {
  personCode: string;
  name: string;
  imageUrl: string | null;
};

export type Transfer = {
  personCode: string;
  name: string;
  imageUrl: string | null;
  /** The other club: where he came from or went to; null if not a EuroLeague club. */
  club: TeamSummary | null;
  /** Epoch ms of the move; null when the contracts do not say. */
  date: number | null;
};

export type ClubTransfers = { arrivals: Transfer[]; departures: Transfer[] };

const byDateDesc = (a: Transfer, b: Transfer) =>
  (b.date ?? -Infinity) - (a.date ?? -Infinity) || a.name.localeCompare(b.name);

/**
 * This season's players who joined the club from another EuroLeague club,
 * and those who left it (with the club they joined, if it is in the league).
 * Built from the contracts (`careerStints`): a player who only ever had this
 * club and is no longer active there left it for a club outside the league.
 */
export function clubTransfers(roster: TransferStint[], teamCode: string): ClubTransfers {
  const arrivals: Transfer[] = [];
  const departures: Transfer[] = [];
  const players = Map.groupBy(
    roster.filter((e) => e.role === "J"),
    (e) => e.personCode,
  );

  for (const [personCode, entries] of players) {
    const here = entries.filter((e) => e.club.code === teamCode);
    if (here.length === 0) continue;
    const { name, imageUrl } = here.at(-1)!;
    const person = { personCode, name, imageUrl };
    const career: CareerStint[] = careerStints(entries);

    if (career.length === 0) {
      // Only this club this season: he left if no contract here is active.
      if (here.some((e) => e.active)) continue;
      const ends = here.map((e) => e.endDate).filter((d): d is number => d !== null);
      departures.push({
        ...person,
        club: null,
        date: ends.length ? Math.max(...ends) : null,
      });
      continue;
    }

    career.forEach((stint, i) => {
      if (stint.club.code !== teamCode) return;
      if (i > 0) arrivals.push({ ...person, club: career[i - 1].club, date: stint.from });
      if (!stint.current) {
        departures.push({ ...person, club: career[i + 1]?.club ?? null, date: stint.to });
      }
    });
  }

  return {
    arrivals: arrivals.toSorted(byDateDesc),
    departures: departures.toSorted(byDateDesc),
  };
}

// ---------------------------------------------------------------------------
// Club leaders

export type ClubLeaderKey = "pir" | "points" | "rebounds" | "assists";

export const CLUB_LEADER_KEYS: { key: ClubLeaderKey; label: string; title: string }[] = [
  { key: "pir", label: "PIR", title: "Performance index rating" },
  { key: "points", label: "PTS", title: "Points" },
  { key: "rebounds", label: "REB", title: "Rebounds" },
  { key: "assists", label: "AST", title: "Assists" },
];

export type ClubLeader = {
  key: ClubLeaderKey;
  label: string;
  title: string;
  player: Player;
  value: number;
  games: number;
};

/**
 * The club's leader per game in PIR, points, rebounds and assists, from his
 * games for this club only, among its current players who played at least
 * half of what its busiest player did (`minGamesFor`, as the league leaders).
 */
export function clubLeaders(
  totals: PlayerClubTotals[],
  players: Player[],
  teamCode: string,
): ClubLeader[] {
  const current = new Map(
    players.filter((p) => p.team.code === teamCode).map((p) => [p.code, p]),
  );
  const mine = totals.filter(
    (t) => t.teamCode === teamCode && t.games > 0 && current.has(t.playerCode),
  );
  const minGames = minGamesFor(Math.max(0, ...mine.map((t) => t.games)));
  const eligible = mine.filter((t) => t.games >= minGames);

  return CLUB_LEADER_KEYS.flatMap(({ key, label, title }) => {
    const best = eligible.reduce<PlayerClubTotals | null>(
      (top, t) => (top === null || t[key] / t.games > top[key] / top.games ? t : top),
      null,
    );
    return best
      ? [
          {
            key,
            label,
            title,
            player: current.get(best.playerCode)!,
            value: best[key] / best.games,
            games: best.games,
          },
        ]
      : [];
  });
}

// ---------------------------------------------------------------------------
// Club season numbers with league ranks

type ClubSums = Record<
  | "points"
  | "pointsAllowed"
  | "pir"
  | "twoMade"
  | "twoAttempted"
  | "threeMade"
  | "threeAttempted"
  | "ftMade"
  | "ftAttempted"
  | "offRebounds"
  | "defRebounds"
  | "rebounds"
  | "assists"
  | "steals"
  | "turnovers"
  | "blocks"
  | "foulsCommitted"
  | "foulsDrawn",
  number
>;

const BOX_KEYS = [
  "pir",
  "twoMade",
  "twoAttempted",
  "threeMade",
  "threeAttempted",
  "ftMade",
  "ftAttempted",
  "offRebounds",
  "defRebounds",
  "rebounds",
  "assists",
  "steals",
  "turnovers",
  "blocks",
  "foulsCommitted",
  "foulsDrawn",
] as const satisfies readonly (keyof ClubSums & keyof DetailedClubTotals)[];

type ClubSeason = {
  code: string;
  /** Played games in the schedule: points for and against come from these. */
  games: number;
  /** Games with a box score: the box columns are divided by these. */
  boxed: number;
  sums: ClubSums;
};

function clubSeasons(
  clubs: TeamSummary[],
  schedule: ScheduledGame[],
  totals: DetailedClubTotals[],
  squads: TeamSquad[],
): ClubSeason[] {
  const boxed = new Map(squads.map((s) => [s.teamCode, s.gameDates.length]));
  return clubs.map(({ code }) => {
    const sums = Object.fromEntries(
      [...BOX_KEYS, "points", "pointsAllowed"].map((k) => [k, 0]),
    ) as ClubSums;
    for (const t of totals) {
      if (t.teamCode !== code) continue;
      for (const k of BOX_KEYS) sums[k] += t[k];
    }
    let games = 0;
    for (const g of schedule) {
      if (!g.played || (g.home.code !== code && g.away.code !== code)) continue;
      const side = teamSide(g, code);
      games++;
      sums.points += side.teamScore;
      sums.pointsAllowed += side.opponentScore;
    }
    return { code, games, boxed: boxed.get(code) ?? 0, sums };
  });
}

/**
 * League ranks of one value (1 = best), clubs without a value left out.
 * Compared at display precision (one decimal), so equal-looking values share
 * a place and the next one skips (1, 2, 2, 4), as `leagueRanks` does.
 */
export function rankClubs(
  values: { code: string; value: number | null }[],
  lowerIsBetter = false,
): Map<string, ClubRank> {
  const round = (v: number) => Math.round(v * 10) / 10;
  const valued = values
    .filter((v): v is { code: string; value: number } => v.value != null)
    .map((v) => ({ code: v.code, value: round(v.value) }))
    .toSorted((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value));
  const ranks = new Map<string, ClubRank>();
  valued.forEach((entry, i) => {
    const prev = valued[i - 1];
    const rank = prev && prev.value === entry.value ? ranks.get(prev.code)!.rank : i + 1;
    ranks.set(entry.code, { rank, of: valued.length });
  });
  return ranks;
}

/** Bar length for a rank: the leader gets a full bar, the last club 1/of. */
export function rankBar(rank: ClubRank | null): number {
  return rank ? (rank.of - rank.rank + 1) / rank.of : 0;
}

export type TeamStatLine = {
  key: string;
  label: string;
  title: string;
  /** Per game or season total; a percentage for shooting; null without games. */
  value: number | null;
  /** Shooting: made and attempted (per game or totals, like `value`'s mode). */
  made?: number;
  attempted?: number;
  /** "+5.2" style for the point difference. */
  signed?: boolean;
  lowerIsBetter?: boolean;
  /** Always ranked by the per-game value (or the percentage), whatever the mode. */
  rank: ClubRank | null;
};

export type TeamStatSection = { id: string; title: string; lines: TeamStatLine[] };

type LineDef = {
  key: string;
  label: string;
  title: string;
  lowerIsBetter?: boolean;
  signed?: boolean;
} & (
  | { kind: "points"; sum: (s: ClubSums) => number }
  | { kind: "box"; sum: (s: ClubSums) => number }
  | { kind: "shot"; made: (s: ClubSums) => number; attempted: (s: ClubSums) => number }
);

const SECTIONS: { id: string; title: string; lines: LineDef[] }[] = [
  {
    id: "general",
    title: "General",
    lines: [
      {
        key: "points",
        label: "PTS",
        title: "Points",
        kind: "points",
        sum: (s) => s.points,
      },
      {
        key: "pointsAllowed",
        label: "OPP",
        title: "Points allowed",
        kind: "points",
        sum: (s) => s.pointsAllowed,
        lowerIsBetter: true,
      },
      {
        key: "pointDiff",
        label: "+/-",
        title: "Point difference",
        kind: "points",
        sum: (s) => s.points - s.pointsAllowed,
        signed: true,
      },
      {
        key: "pir",
        label: "PIR",
        title: "Performance index rating",
        kind: "box",
        sum: (s) => s.pir,
      },
    ],
  },
  {
    id: "shooting",
    title: "Shooting",
    lines: [
      {
        key: "two",
        label: "2FG",
        title: "Two-pointers",
        kind: "shot",
        made: (s) => s.twoMade,
        attempted: (s) => s.twoAttempted,
      },
      {
        key: "three",
        label: "3FG",
        title: "Three-pointers",
        kind: "shot",
        made: (s) => s.threeMade,
        attempted: (s) => s.threeAttempted,
      },
      {
        key: "ft",
        label: "FT",
        title: "Free throws",
        kind: "shot",
        made: (s) => s.ftMade,
        attempted: (s) => s.ftAttempted,
      },
      {
        key: "fg",
        label: "FG",
        title: "Field goals",
        kind: "shot",
        made: (s) => s.twoMade + s.threeMade,
        attempted: (s) => s.twoAttempted + s.threeAttempted,
      },
    ],
  },
  {
    id: "other",
    title: "Other",
    lines: [
      {
        key: "or",
        label: "OR",
        title: "Offensive rebounds",
        kind: "box",
        sum: (s) => s.offRebounds,
      },
      {
        key: "dr",
        label: "DR",
        title: "Defensive rebounds",
        kind: "box",
        sum: (s) => s.defRebounds,
      },
      {
        key: "tr",
        label: "TR",
        title: "Total rebounds",
        kind: "box",
        sum: (s) => s.rebounds,
      },
      { key: "ast", label: "AST", title: "Assists", kind: "box", sum: (s) => s.assists },
      { key: "stl", label: "STL", title: "Steals", kind: "box", sum: (s) => s.steals },
      {
        key: "to",
        label: "TO",
        title: "Turnovers",
        kind: "box",
        sum: (s) => s.turnovers,
        lowerIsBetter: true,
      },
      { key: "blk", label: "BLK", title: "Blocks", kind: "box", sum: (s) => s.blocks },
      {
        key: "cm",
        label: "CM",
        title: "Fouls committed",
        kind: "box",
        sum: (s) => s.foulsCommitted,
        lowerIsBetter: true,
      },
      {
        key: "rv",
        label: "RV",
        title: "Fouls drawn",
        kind: "box",
        sum: (s) => s.foulsDrawn,
      },
    ],
  },
];

/**
 * One club's season in three sections (General, Shooting, Other), per game or
 * as totals, each line with the club's place in the league. Points for and
 * against come from the schedule's final scores (every played game); the box
 * columns from the players' totals divided by the games that have a box score,
 * as `teamSeasonStats` does. Shooting ranks by percentage, the rest by the
 * per-game value; fewer is better for points allowed, turnovers and fouls
 * committed.
 */
export function teamStatSections(
  clubs: TeamSummary[],
  schedule: ScheduledGame[],
  totals: DetailedClubTotals[],
  squads: TeamSquad[],
  teamCode: string,
  mode: StatMode,
): TeamStatSection[] {
  const seasons = clubSeasons(clubs, schedule, totals, squads);
  const me = seasons.find((s) => s.code === teamCode);

  const perGame = (s: ClubSeason, def: LineDef): number | null => {
    if (def.kind === "shot") {
      return s.boxed > 0 ? shootingPct(def.made(s.sums), def.attempted(s.sums)) : null;
    }
    const games = def.kind === "points" ? s.games : s.boxed;
    return games > 0 ? def.sum(s.sums) / games : null;
  };

  return SECTIONS.map(({ id, title, lines }) => ({
    id,
    title,
    lines: lines.map((def): TeamStatLine => {
      const ranks = rankClubs(
        seasons.map((s) => ({ code: s.code, value: perGame(s, def) })),
        def.lowerIsBetter,
      );
      const base = {
        key: def.key,
        label: def.label,
        title: def.title,
        signed: def.signed,
        lowerIsBetter: def.lowerIsBetter,
        rank: ranks.get(teamCode) ?? null,
      };
      if (!me) return { ...base, value: null };
      if (def.kind === "shot") {
        const divisor = mode === "totals" || me.boxed === 0 ? 1 : me.boxed;
        return {
          ...base,
          value: perGame(me, def),
          made: def.made(me.sums) / divisor,
          attempted: def.attempted(me.sums) / divisor,
        };
      }
      const games = def.kind === "points" ? me.games : me.boxed;
      return {
        ...base,
        value:
          games === 0
            ? null
            : mode === "totals"
              ? def.sum(me.sums)
              : def.sum(me.sums) / games,
      };
    }),
  }));
}

// ---------------------------------------------------------------------------
// Splits

export type TeamSplit = {
  key: string;
  label: string;
  wins: number;
  losses: number;
  /** Per game, final scores. */
  pointsFor: number;
  pointsAgainst: number;
};

export type TeamSplits = {
  /** Home, Away. */
  venue: TeamSplit[];
  /** vs top 6, vs others (by the current table); empty without a table. */
  opponent: TeamSplit[];
};

function teamSplit(
  key: string,
  label: string,
  games: ScheduledGame[],
  teamCode: string,
): TeamSplit[] {
  if (games.length === 0) return [];
  const sides = games.map((g) => teamSide(g, teamCode));
  const sum = (f: (s: TeamGameSide) => number) => sides.reduce((n, s) => n + f(s), 0);
  const wins = sides.filter((s) => s.won).length;
  return [
    {
      key,
      label,
      wins,
      losses: sides.length - wins,
      pointsFor: sum((s) => s.teamScore) / sides.length,
      pointsAgainst: sum((s) => s.opponentScore) / sides.length,
    },
  ];
}

/**
 * The club's record and points per game at home and away, and against the
 * clubs now in the top `topClubs` of the table and the others. Played games
 * only; a side without games is left out.
 */
export function teamSplits(
  schedule: ScheduledGame[],
  teamCode: string,
  topClubs: ReadonlySet<string> = new Set(),
  topLabel = "vs top 6",
): TeamSplits {
  const played = schedule.filter(
    (g) => g.played && (g.home.code === teamCode || g.away.code === teamCode),
  );
  const isHome = (g: ScheduledGame) => g.home.code === teamCode;
  const vsTop = (g: ScheduledGame) => topClubs.has(teamSide(g, teamCode).opponent.code);
  return {
    venue: [
      ...teamSplit("home", "Home", played.filter(isHome), teamCode),
      ...teamSplit(
        "away",
        "Away",
        played.filter((g) => !isHome(g)),
        teamCode,
      ),
    ],
    opponent:
      topClubs.size === 0
        ? []
        : [
            ...teamSplit("top", topLabel, played.filter(vsTop), teamCode),
            ...teamSplit(
              "others",
              "vs others",
              played.filter((g) => !vsTop(g)),
              teamCode,
            ),
          ],
  };
}
