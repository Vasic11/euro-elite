/**
 * Display helpers of the game page: best players of each side, the team
 * statistics split into sections, the box score's column groups for phones,
 * period headers and "in N days". They only rearrange numbers that
 * `game.ts`, `gameCenter.ts` and `boxScore.ts` already compute.
 * Pure functions, no API, DB or React.
 */
import { dayKey } from "@/lib/euroleague/format";

import { formatMinutes, type StatRow } from "./boxScore";
import { type ComparisonRow, teamComparison } from "./gameCenter";
import type { GamePlayerLine } from "./game";

/**
 * The side's `count` best players by PIR among those who got on the court.
 * Ties go to fewer minutes, then name (as `sideLeader`), so the same game
 * always shows the same players.
 */
export function bestOnTeam(
  players: GamePlayerLine[],
  isHome: boolean,
  count = 2,
): GamePlayerLine[] {
  return players
    .filter((p) => p.isHome === isHome && p.line.seconds > 0)
    .toSorted(
      (a, b) =>
        b.line.pir - a.line.pir ||
        a.line.seconds - b.line.seconds ||
        a.name.localeCompare(b.name),
    )
    .slice(0, count);
}

export type StatSection = { title: string; rows: ComparisonRow[] };

/**
 * Every row of `teamComparison`, in its order, split in two: shooting
 * (made-attempted and percentage) and the counting stats.
 */
export function teamStatSections(home: StatRow, away: StatRow): StatSection[] {
  const rows = teamComparison(home, away);
  return [
    { title: "Shooting", rows: rows.filter((r) => r.percent) },
    { title: "Other", rows: rows.filter((r) => !r.percent) },
  ];
}

/** The rows of the short comparison on the Overview tab. */
const OVERVIEW_ROWS = ["Field goals", "Total rebounds", "Assists", "Turnovers"];

/** Field goals, rebounds, assists and turnovers, from `teamComparison`. */
export function overviewComparison(home: StatRow, away: StatRow): ComparisonRow[] {
  const rows = teamComparison(home, away);
  return OVERVIEW_ROWS.flatMap((label) => rows.filter((r) => r.label === label));
}

/** A column of the phone box score; shooting columns hold made-attempted and %. */
export type BoxColumnKey =
  | "min"
  | "pts"
  | "2fg"
  | "3fg"
  | "ft"
  | "or"
  | "dr"
  | "tr"
  | "ast"
  | "stl"
  | "to"
  | "fv"
  | "ag"
  | "cm"
  | "rv"
  | "pm"
  | "pir";

export const BOX_COLUMNS: Record<BoxColumnKey, { header: string; title: string }> = {
  min: { header: "MIN", title: "Minutes" },
  pts: { header: "PTS", title: "Points" },
  "2fg": { header: "2FG", title: "Two-pointers made-attempted and percentage" },
  "3fg": { header: "3FG", title: "Three-pointers made-attempted and percentage" },
  ft: { header: "FT", title: "Free throws made-attempted and percentage" },
  or: { header: "OR", title: "Offensive rebounds" },
  dr: { header: "DR", title: "Defensive rebounds" },
  tr: { header: "TR", title: "Total rebounds" },
  ast: { header: "AST", title: "Assists" },
  stl: { header: "STL", title: "Steals" },
  to: { header: "TO", title: "Turnovers" },
  fv: { header: "FV", title: "Blocks made" },
  ag: { header: "AG", title: "Shots blocked by opponents" },
  cm: { header: "CM", title: "Fouls committed" },
  rv: { header: "RV", title: "Fouls drawn" },
  pm: { header: "+/-", title: "Plus-minus" },
  pir: { header: "PIR", title: "Performance index rating" },
};

export type BoxGroupId = "basic" | "shooting" | "boards" | "other";

/**
 * The phone box score shows one group at a time instead of scrolling
 * sideways. Together the four groups hold every column of the desktop table.
 */
export const BOX_GROUPS: { id: BoxGroupId; label: string; columns: BoxColumnKey[] }[] = [
  { id: "basic", label: "Basic", columns: ["min", "pts", "tr", "ast", "pir"] },
  { id: "shooting", label: "Shooting", columns: ["2fg", "3fg", "ft"] },
  { id: "boards", label: "Boards", columns: ["or", "dr", "tr", "stl", "to"] },
  { id: "other", label: "Other", columns: ["fv", "ag", "cm", "rv", "pm"] },
];

/** A cell: the number, and for shooting the percentage under it. */
export type BoxCell = { text: string; pct: string | null };

const pctText = (pct: number | null) => (pct == null ? "—" : `${pct.toFixed(1)}%`);

/**
 * One cell of the phone box score: totals (one player or the team in a game)
 * as whole numbers, averages (a player's game log) with one decimal.
 */
export function boxCell(row: StatRow, key: BoxColumnKey): BoxCell {
  const v = row.values;
  const fmt = (n: number) =>
    row.mode === "averages" ? n.toFixed(1) : String(Math.round(n));
  const plain = (n: number): BoxCell => ({ text: fmt(n), pct: null });
  const madeAtt = (made: number, att: number) => `${fmt(made)}-${fmt(att)}`;
  switch (key) {
    case "min":
      return { text: formatMinutes(v.seconds), pct: null };
    case "pts":
      return plain(v.points);
    case "2fg":
      return { text: madeAtt(v.twoMade, v.twoAttempted), pct: pctText(row.twoPct) };
    case "3fg":
      return {
        text: madeAtt(v.threeMade, v.threeAttempted),
        pct: pctText(row.threePct),
      };
    case "ft":
      return { text: madeAtt(v.ftMade, v.ftAttempted), pct: pctText(row.ftPct) };
    case "or":
      return plain(v.offRebounds);
    case "dr":
      return plain(v.defRebounds);
    case "tr":
      return plain(v.rebounds);
    case "ast":
      return plain(v.assists);
    case "stl":
      return plain(v.steals);
    case "to":
      return plain(v.turnovers);
    case "fv":
      return plain(v.blocks);
    case "ag":
      return plain(v.blocksAgainst);
    case "cm":
      return plain(v.foulsCommitted);
    case "rv":
      return plain(v.foulsDrawn);
    case "pm":
      return { text: (v.plusMinus > 0 ? "+" : "") + fmt(v.plusMinus), pct: null };
    case "pir":
      return plain(v.pir);
  }
}

/** "Q1".."Q4", then "OT" for a single overtime, "OT1", "OT2"... for more. */
export function periodHeaders(count: number): string[] {
  return Array.from({ length: count }, (_, i) =>
    i < 4 ? `Q${i + 1}` : count === 5 ? "OT" : `OT${i - 3}`,
  );
}

/** Belgrade calendar days from `now` to the game (negative once it is past). */
export function daysUntil(iso: string, now: Date): number {
  const day = (key: string) => Date.parse(`${key}T00:00:00Z`);
  return Math.round((day(dayKey(iso)) - day(dayKey(now))) / 86_400_000);
}

/** "Today", "Tomorrow", "in 3 days"; null for a day already past. */
export function relativeDayLabel(days: number): string | null {
  if (days < 0) return null;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `in ${days} days`;
}
