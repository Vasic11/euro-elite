/**
 * Columns of the sortable stat tables (Players, Teams): what a column shows,
 * the number it sorts by, and how it fits a phone. Pure (strings and numbers),
 * so the formatting is tested without React; `components/stats/DataTable`
 * draws them.
 */
import { formatMinutes, type StatRow } from "./boxScore";
import type { TeamTableLine } from "./teamView";

export type TableColumn<T> = {
  key: string;
  header: string;
  /** Full name for the tooltip and screen readers. */
  title: string;
  /** A shared header above consecutive columns (2FG, REB, ...), wide tables only. */
  group?: string;
  /** What the column sorts by; null goes to the bottom. */
  value: (item: T) => number | null;
  text: (item: T) => string;
  /** A second, smaller line (the percentage under made-attempted on a phone). */
  sub?: (item: T) => string;
  /** The sort key when it is another column's (a phone "2FG" sorts like "2FG %"). */
  sortKey?: string;
  /** Fewer is better: the first click sorts ascending. */
  lowerIsBetter?: boolean;
  /** "pir": the highlighted column; "muted": grey text (minutes, games). */
  tone?: "pir" | "muted";
  /** Width in the fixed phone tables: xs 28, s 32, n 40, m 44, l 60 px. */
  size?: "xs" | "s" | "n" | "m" | "l";
};

/** The look of a column, without its numbers. */
type ColumnStyle = Partial<
  Pick<TableColumn<unknown>, "group" | "tone" | "lowerIsBetter" | "size">
>;

/** The sort key of a column. */
export const sortKeyOf = (c: Pick<TableColumn<unknown>, "key" | "sortKey">) =>
  c.sortKey ?? c.key;

const DASH = "—";

/** Averages with one decimal, totals as whole numbers. */
export function statNumber(row: StatRow, value: number): string {
  return row.mode === "averages" ? value.toFixed(1) : String(Math.round(value));
}

export const pctText = (pct: number | null) => (pct == null ? DASH : pct.toFixed(1));

/** Builds the stat columns for items that carry a `StatRow` (or none yet). */
function stat<T>(
  get: (item: T) => StatRow | null,
  def: Omit<TableColumn<T>, "value" | "text" | "sub"> & {
    value: (row: StatRow) => number | null;
    text: (row: StatRow) => string;
    sub?: (row: StatRow) => string;
  },
): TableColumn<T> {
  const { value, text, sub, ...rest } = def;
  return {
    ...rest,
    value: (item) => {
      const row = get(item);
      return row ? value(row) : null;
    },
    text: (item) => {
      const row = get(item);
      return row ? text(row) : DASH;
    },
    sub: sub
      ? (item) => {
          const row = get(item);
          return row ? sub(row) : "";
        }
      : undefined,
  };
}

/**
 * Every column of a player's season, in the euroleague.net order: the desktop
 * table and the phone's "All". Made-attempted sorts by makes, "%" by the
 * percentage.
 */
export function playerStatColumns<T>(get: (item: T) => StatRow | null): TableColumn<T>[] {
  const s = (def: Parameters<typeof stat<T>>[1]) => stat(get, def);
  const count = (
    key: string,
    header: string,
    title: string,
    pick: (v: StatRow["values"]) => number,
    extra: ColumnStyle = {},
  ) =>
    s({
      key,
      header,
      title,
      value: (r) => pick(r.values),
      text: (r) => statNumber(r, pick(r.values)),
      ...extra,
    });
  const shot = (
    prefix: string,
    group: string,
    title: string,
    made: (v: StatRow["values"]) => number,
    att: (v: StatRow["values"]) => number,
    pct: (r: StatRow) => number | null,
  ) => [
    s({
      key: `${prefix}ma`,
      header: "M-A",
      title: `${title} made-attempted`,
      group,
      value: (r) => made(r.values),
      text: (r) => `${statNumber(r, made(r.values))}-${statNumber(r, att(r.values))}`,
    }),
    s({
      key: `${prefix}p`,
      header: "%",
      title: `${title} percentage`,
      group,
      value: pct,
      text: (r) => pctText(pct(r)),
    }),
  ];

  return [
    s({
      key: "gp",
      header: "GP",
      title: "Games played",
      value: (r) => r.games,
      text: (r) => String(r.games),
      tone: "muted",
      size: "xs",
    }),
    s({
      key: "gs",
      header: "GS",
      title: "Games started",
      value: (r) => r.starts,
      text: (r) => String(r.starts),
      tone: "muted",
    }),
    s({
      key: "min",
      header: "MIN",
      title: "Minutes",
      value: (r) => r.values.seconds,
      text: (r) => formatMinutes(r.values.seconds),
      tone: "muted",
      size: "m",
    }),
    count("pts", "PTS", "Points", (v) => v.points),
    ...shot(
      "2",
      "2FG",
      "Two-pointers",
      (v) => v.twoMade,
      (v) => v.twoAttempted,
      (r) => r.twoPct,
    ),
    ...shot(
      "3",
      "3FG",
      "Three-pointers",
      (v) => v.threeMade,
      (v) => v.threeAttempted,
      (r) => r.threePct,
    ),
    ...shot(
      "f",
      "FT",
      "Free throws",
      (v) => v.ftMade,
      (v) => v.ftAttempted,
      (r) => r.ftPct,
    ),
    count("or", "OR", "Offensive rebounds", (v) => v.offRebounds, { group: "REB" }),
    count("dr", "DR", "Defensive rebounds", (v) => v.defRebounds, { group: "REB" }),
    count("tr", "TR", "Total rebounds", (v) => v.rebounds, { group: "REB" }),
    count("ast", "AST", "Assists", (v) => v.assists),
    count("stl", "STL", "Steals", (v) => v.steals),
    count("to", "TO", "Turnovers", (v) => v.turnovers),
    count("fv", "FV", "Blocks made", (v) => v.blocks, { group: "BLK" }),
    count("ag", "AG", "Shots blocked by opponents", (v) => v.blocksAgainst, {
      group: "BLK",
    }),
    count("cm", "CM", "Fouls committed", (v) => v.foulsCommitted, { group: "FOULS" }),
    count("rv", "RV", "Fouls drawn", (v) => v.foulsDrawn, { group: "FOULS" }),
    s({
      key: "pm",
      header: "+/-",
      title: "Plus-minus",
      value: (r) => r.values.plusMinus,
      text: (r) => {
        const t = statNumber(r, r.values.plusMinus);
        return r.values.plusMinus > 0 ? `+${t}` : t;
      },
    }),
    count("pir", "PIR", "Performance index rating", (v) => v.pir, { tone: "pir" }),
  ];
}

/**
 * The phone's shooting columns: made-attempted with the percentage under it,
 * sorted by the percentage (the same sort as the wide table's "%").
 */
export function playerShotColumns<T>(get: (item: T) => StatRow | null): TableColumn<T>[] {
  const shot = (
    key: string,
    header: string,
    title: string,
    made: (v: StatRow["values"]) => number,
    att: (v: StatRow["values"]) => number,
    pct: (r: StatRow) => number | null,
    sortKey: string,
  ) =>
    stat(get, {
      key,
      header,
      title: `${title} made-attempted and percentage`,
      sortKey,
      size: "l",
      value: pct,
      text: (r) => `${statNumber(r, made(r.values))}-${statNumber(r, att(r.values))}`,
      sub: (r) => (pct(r) == null ? DASH : `${pctText(pct(r))}%`),
    });
  return [
    shot(
      "2fg",
      "2FG",
      "Two-pointers",
      (v) => v.twoMade,
      (v) => v.twoAttempted,
      (r) => r.twoPct,
      "2p",
    ),
    shot(
      "3fg",
      "3FG",
      "Three-pointers",
      (v) => v.threeMade,
      (v) => v.threeAttempted,
      (r) => r.threePct,
      "3p",
    ),
    shot(
      "ft",
      "FT",
      "Free throws",
      (v) => v.ftMade,
      (v) => v.ftAttempted,
      (r) => r.ftPct,
      "fp",
    ),
  ];
}

/** A per-game or total club number: one decimal per game, whole totals. */
function teamNumber(line: TeamTableLine, value: number | null, signed = false): string {
  if (value == null) return DASH;
  const t = line.mode === "averages" ? value.toFixed(1) : String(Math.round(value));
  return signed && value > 0 ? `+${t}` : t;
}

type TeamKey = keyof TeamTableLine["values"];

/**
 * Every column of the Teams table (desktop and the phone's "All"). Points
 * come from the final scores (overtime included), unlike the standings'
 * PTS+/PTS-.
 */
export function teamColumns(): TableColumn<TeamTableLine>[] {
  const count = (
    key: string,
    header: string,
    title: string,
    k: TeamKey,
    extra: ColumnStyle = {},
  ): TableColumn<TeamTableLine> => ({
    key,
    header,
    title,
    value: (l) => l.values[k],
    text: (l) => teamNumber(l, l.values[k], k === "pointDiff"),
    ...extra,
  });
  const shot = (
    prefix: string,
    group: string,
    title: string,
    made: TeamKey,
    att: TeamKey,
    pct: (l: TeamTableLine) => number | null,
  ): TableColumn<TeamTableLine>[] => [
    {
      key: `${prefix}ma`,
      header: "M-A",
      title: `${title} made-attempted`,
      group,
      value: (l) => l.values[made],
      text: (l) =>
        l.values[made] == null
          ? DASH
          : `${teamNumber(l, l.values[made])}-${teamNumber(l, l.values[att])}`,
    },
    {
      key: `${prefix}p`,
      header: "%",
      title: `${title} percentage`,
      group,
      value: pct,
      text: (l) => pctText(pct(l)),
    },
  ];
  // No GP: W-L already says how many games each club has played.
  return [
    {
      key: "wl",
      header: "W-L",
      title: "Wins and losses",
      value: (l) => l.wins,
      text: (l) => `${l.wins}-${l.losses}`,
      size: "n",
    },
    count("pts", "PTS", "Points scored (final scores, overtime included)", "points", {
      size: "n",
    }),
    count(
      "opp",
      "OPP",
      "Points allowed (final scores, overtime included)",
      "pointsAllowed",
      { lowerIsBetter: true, size: "n" },
    ),
    count("diff", "+/-", "Point difference", "pointDiff", { size: "n" }),
    ...shot("2", "2FG", "Two-pointers", "twoMade", "twoAttempted", (l) => l.twoPct),
    ...shot(
      "3",
      "3FG",
      "Three-pointers",
      "threeMade",
      "threeAttempted",
      (l) => l.threePct,
    ),
    ...shot("f", "FT", "Free throws", "ftMade", "ftAttempted", (l) => l.ftPct),
    count("or", "OR", "Offensive rebounds", "offRebounds", { group: "REB" }),
    count("dr", "DR", "Defensive rebounds", "defRebounds", { group: "REB" }),
    count("tr", "TR", "Total rebounds", "rebounds", { group: "REB" }),
    count("ast", "AST", "Assists", "assists"),
    count("stl", "STL", "Steals", "steals"),
    count("to", "TO", "Turnovers", "turnovers", { lowerIsBetter: true }),
    count("blk", "BLK", "Blocks", "blocks"),
    count("cm", "CM", "Fouls committed", "foulsCommitted", {
      group: "FOULS",
      lowerIsBetter: true,
    }),
    count("rv", "RV", "Fouls drawn", "foulsDrawn", { group: "FOULS" }),
    count("pir", "PIR", "Performance index rating", "pir", { tone: "pir", size: "m" }),
  ];
}

/** The Teams table's shooting columns on a phone, sorted by the percentage. */
export function teamShotColumns(): TableColumn<TeamTableLine>[] {
  const shot = (
    key: string,
    header: string,
    title: string,
    made: TeamKey,
    att: TeamKey,
    pct: (l: TeamTableLine) => number | null,
    sortKey: string,
  ): TableColumn<TeamTableLine> => ({
    key,
    header,
    title: `${title} made-attempted and percentage`,
    sortKey,
    size: "l",
    value: pct,
    text: (l) =>
      l.values[made] == null
        ? DASH
        : `${teamNumber(l, l.values[made])}-${teamNumber(l, l.values[att])}`,
    sub: (l) => (pct(l) == null ? DASH : `${pctText(pct(l))}%`),
  });
  return [
    shot("2fg", "2FG", "Two-pointers", "twoMade", "twoAttempted", (l) => l.twoPct, "2p"),
    shot(
      "3fg",
      "3FG",
      "Three-pointers",
      "threeMade",
      "threeAttempted",
      (l) => l.threePct,
      "3p",
    ),
    shot("ft", "FT", "Free throws", "ftMade", "ftAttempted", (l) => l.ftPct, "fp"),
  ];
}

/**
 * The phone shows one group of columns at a time in a fixed-width table (no
 * sideways scroll), or "All": the wide table scrolling inside its card. The
 * same pattern as the box score (`BOX_GROUPS`).
 */
export type PhoneView = "basic" | "shooting" | "boards" | "other" | "all";

export const PHONE_VIEWS: { value: PhoneView; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "shooting", label: "Shooting" },
  { value: "boards", label: "Boards" },
  { value: "other", label: "Other" },
  { value: "all", label: "All" },
];

/**
 * The phone groups. Each one leaves the name column at least ~85 px on a
 * 320 px phone (the full last name), so Basic has five narrow columns and
 * minutes moved to Other; every column is still in "All".
 */
export const PLAYER_PHONE_GROUPS: Record<Exclude<PhoneView, "all">, readonly string[]> = {
  basic: ["gp", "pts", "tr", "ast", "pir"],
  shooting: ["2fg", "3fg", "ft"],
  boards: ["or", "dr", "tr", "stl", "to"],
  other: ["min", "fv", "cm", "rv", "pm"],
};

/** Club numbers are wider (90.9, 105.7): four 40 px columns in Basic, PIR in Other. */
export const TEAM_PHONE_GROUPS: Record<Exclude<PhoneView, "all">, readonly string[]> = {
  basic: ["wl", "pts", "opp", "diff"],
  shooting: ["2fg", "3fg", "ft"],
  boards: ["or", "dr", "tr", "ast", "stl"],
  other: ["to", "blk", "cm", "rv", "pir"],
};

/** Picks columns by key, in the given order (a phone group). */
export function pickColumns<T>(
  columns: TableColumn<T>[],
  keys: readonly string[],
): TableColumn<T>[] {
  return keys.map((k) => {
    const c = columns.find((col) => col.key === k);
    if (!c) throw new Error(`Unknown column ${k}`);
    return c;
  });
}
