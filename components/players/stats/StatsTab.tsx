"use client";

import Link from "next/link";
import { useState } from "react";

import { ScrollShadow } from "@/components/games/BoxGroupTable";
import { ClubCrest } from "@/components/games/ClubCrest";
import { Segmented } from "@/components/ui/Segmented";
import { ordinal } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { formatMinutes, shootingPct, type StatRow } from "@/lib/stats/boxScore";
import { boxCell, type BoxColumnKey } from "@/lib/stats/gameView";
import type { PlayerSplits, RankKey, SeasonRanks } from "@/lib/stats/playerView";

import { ClubName } from "@/components/players/log/GameLogTable";

import { StatTable } from "./StatTable";

export type StatsMode = "averages" | "totals" | "per36";

const MODES: { value: StatsMode; label: string }[] = [
  { value: "averages", label: "Averages" },
  { value: "totals", label: "Totals" },
  { value: "per36", label: "Per 36" },
];

const MODE_NOTE: Record<StatsMode, string> = {
  averages: "per game",
  totals: "totals",
  per36: "per 36 minutes",
};

export type ClubItem = { team: TeamSummary | null; row: StatRow };

/** A league rank beside a number: "#4", read as "4th in the league". */
export function Rank({ rank }: { rank: number | undefined }) {
  if (rank == null) return null;
  return (
    <span className="ml-1.5 rounded-sm bg-accent-soft px-1 py-px font-display text-xs font-bold text-accent-ink tabular-nums">
      <span aria-hidden>#{rank}</span>
      <span className="sr-only">, {ordinal(rank)} in the league</span>
    </span>
  );
}

type Item = { label: string; title: string; value: string; pct?: string; rank?: RankKey };

const cell = (row: StatRow, key: BoxColumnKey) => boxCell(row, key).text;
const pctOf = (row: StatRow, key: BoxColumnKey) => boxCell(row, key).pct ?? undefined;

function fieldGoals(row: StatRow): Pick<Item, "value" | "pct"> {
  const v = row.values;
  const made = v.twoMade + v.threeMade;
  const att = v.twoAttempted + v.threeAttempted;
  const fmt = (n: number) =>
    row.mode === "averages" ? n.toFixed(1) : String(Math.round(n));
  const pct = shootingPct(made, att);
  return {
    value: `${fmt(made)}-${fmt(att)}`,
    pct: pct == null ? "—" : `${pct.toFixed(1)}%`,
  };
}

function sections(row: StatRow): { title: string; items: Item[] }[] {
  return [
    {
      title: "General",
      items: [
        { label: "G", title: "Games played", value: String(row.games) },
        { label: "GS", title: "Games started", value: String(row.starts) },
        {
          label: "MIN",
          title: "Minutes",
          value: formatMinutes(row.values.seconds),
          rank: "minutes",
        },
        { label: "PTS", title: "Points", value: cell(row, "pts"), rank: "points" },
        {
          label: "PIR",
          title: "Performance index rating",
          value: cell(row, "pir"),
          rank: "pir",
        },
        { label: "+/−", title: "Plus-minus", value: cell(row, "pm") },
      ],
    },
    {
      title: "Shooting",
      items: [
        {
          label: "2FG",
          title: "Two-pointers",
          value: cell(row, "2fg"),
          pct: pctOf(row, "2fg"),
          rank: "twoPct",
        },
        {
          label: "3FG",
          title: "Three-pointers",
          value: cell(row, "3fg"),
          pct: pctOf(row, "3fg"),
          rank: "threePct",
        },
        {
          label: "FT",
          title: "Free throws",
          value: cell(row, "ft"),
          pct: pctOf(row, "ft"),
          rank: "ftPct",
        },
        {
          label: "FG",
          title: "Field goals",
          ...fieldGoals(row),
          rank: "fgPct",
        },
      ],
    },
    {
      title: "Other",
      items: [
        { label: "OR", title: "Offensive rebounds", value: cell(row, "or") },
        { label: "DR", title: "Defensive rebounds", value: cell(row, "dr") },
        {
          label: "TR",
          title: "Total rebounds",
          value: cell(row, "tr"),
          rank: "rebounds",
        },
        { label: "AST", title: "Assists", value: cell(row, "ast"), rank: "assists" },
        { label: "STL", title: "Steals", value: cell(row, "stl"), rank: "steals" },
        { label: "TO", title: "Turnovers", value: cell(row, "to") },
        { label: "FV", title: "Blocks made", value: cell(row, "fv"), rank: "blocks" },
        { label: "AG", title: "Shots blocked by opponents", value: cell(row, "ag") },
        { label: "CM", title: "Fouls committed", value: cell(row, "cm") },
        { label: "RV", title: "Fouls drawn", value: cell(row, "rv") },
      ],
    },
  ];
}

/** Percentage ranks hold in every mode; the others are per game. */
const isPctRank = (key: RankKey) => key.endsWith("Pct");

/**
 * The Stats tab: Averages / Totals / Per 36 (all three computed on the
 * server, the switch only picks one), every box score column in three
 * sections with the league rank where the season totals have it, the table
 * by club after a transfer, and the splits.
 */
export function StatsTab({
  seasonLabel,
  rows,
  ranks,
  clubs,
  splits,
}: {
  seasonLabel: string;
  rows: Record<StatsMode, StatRow>;
  ranks: SeasonRanks;
  /** One row per club and the total; null when he played for one club. */
  clubs: Record<StatsMode, ClubItem[]> | null;
  splits: PlayerSplits;
}) {
  const [mode, setMode] = useState<StatsMode>("averages");
  const row = rows[mode];
  const games = row.games;

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="stats-heading"
        className="space-y-6 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="stats-heading"
              className="font-display text-2xl leading-none font-extrabold uppercase"
            >
              Season stats
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {seasonLabel} season, {MODE_NOTE[mode]}, {games}{" "}
              {games === 1 ? "game" : "games"} played
            </p>
          </div>
          <Segmented label="Show" value={mode} options={MODES} onChange={setMode} />
        </div>

        {/* General and Shooting on the left, Other on the right: 10 rows each. */}
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
          {[sections(row).slice(0, 2), sections(row).slice(2)].map((column, c) => (
            <div key={c} className="space-y-6">
              {column.map((s) => (
                <div key={s.title}>
                  <h3 className="border-b-2 border-accent pb-1 font-display text-lg font-bold uppercase">
                    {s.title}
                  </h3>
                  <dl className="divide-y divide-line">
                    {s.items.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-baseline justify-between gap-3 py-2"
                      >
                        <dt className="text-sm text-ink-muted">
                          <abbr
                            title={item.title}
                            className="font-semibold text-ink no-underline"
                          >
                            {item.label}
                          </abbr>{" "}
                          <span className="max-sm:hidden">{item.title}</span>
                          {item.pct && <span className="sr-only">, made-attempted</span>}
                        </dt>
                        <dd className="flex shrink-0 items-baseline font-display text-lg font-bold whitespace-nowrap tabular-nums">
                          {item.value}
                          {item.pct && (
                            <span className="ml-2 font-sans text-sm font-semibold text-ink-muted">
                              {item.pct}
                            </span>
                          )}
                          {item.rank && (mode === "averages" || isPctRank(item.rank)) && (
                            <Rank rank={ranks[item.rank]} />
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          ))}
        </div>
        {Object.keys(ranks).length > 0 && (
          <p className="text-xs text-ink-muted">
            <span className="font-display font-bold text-accent-ink">#N</span> is his
            place in the league per game, shown in the top 30 (players with at least half
            the games of the busiest player; percentages also need enough attempts per
            game).
          </p>
        )}
      </section>

      {clubs && (
        <section
          aria-labelledby="clubs-stats-heading"
          className="space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-8"
        >
          <div>
            <h2
              id="clubs-stats-heading"
              className="font-display text-2xl leading-none font-extrabold uppercase"
            >
              By club
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {seasonLabel} season, {MODE_NOTE[mode]}
            </p>
          </div>
          {/* Fits from xl; narrower, it scrolls inside the card with no
              visible scrollbar and a fade on the right (as the box score). */}
          <ScrollShadow label={`${seasonLabel} season by club`}>
            <StatTable
              caption={`${seasonLabel} season by club, ${MODE_NOTE[mode]}`}
              items={clubs[mode]}
              getKey={(i) => i.team?.code ?? "total"}
              getRow={(i) => i.row}
              variant="season"
              emphasize={(i) => i.team == null}
              lead={{
                header: "Club",
                cell: (i) =>
                  i.team ? (
                    <Link
                      href={`/teams/${i.team.code.toLowerCase()}`}
                      className="flex items-center gap-2 font-semibold hover:text-accent-ink hover:underline"
                    >
                      <ClubCrest team={i.team} width={44} className="size-[22px]" />
                      <ClubName team={i.team} />
                    </Link>
                  ) : (
                    "Total"
                  ),
              }}
            />
          </ScrollShadow>
        </section>
      )}

      <SplitsTable splits={splits} />
    </div>
  );
}

type SplitColumn = {
  header: string;
  title: string;
  cell: (row: StatRow) => string;
  /** Only in the full table from `lg`. */
  wide?: boolean;
};

const pctCell = (pct: number | null) => (pct == null ? "—" : pct.toFixed(1));

const SPLIT_COLUMNS: SplitColumn[] = [
  { header: "G", title: "Games played", cell: (r) => String(r.games) },
  {
    header: "MIN",
    title: "Minutes",
    cell: (r) => formatMinutes(r.values.seconds),
    wide: true,
  },
  { header: "PTS", title: "Points", cell: (r) => r.values.points.toFixed(1) },
  {
    header: "REB",
    title: "Rebounds",
    cell: (r) => r.values.rebounds.toFixed(1),
    wide: true,
  },
  { header: "AST", title: "Assists", cell: (r) => r.values.assists.toFixed(1) },
  {
    header: "2FG%",
    title: "Two-point percentage",
    cell: (r) => pctCell(r.twoPct),
    wide: true,
  },
  {
    header: "3FG%",
    title: "Three-point percentage",
    cell: (r) => pctCell(r.threePct),
    wide: true,
  },
  {
    header: "FT%",
    title: "Free throw percentage",
    cell: (r) => pctCell(r.ftPct),
    wide: true,
  },
  {
    header: "+/−",
    title: "Plus-minus",
    cell: (r) => (r.values.plusMinus > 0 ? "+" : "") + r.values.plusMinus.toFixed(1),
    wide: true,
  },
  {
    header: "PIR",
    title: "Performance index rating",
    cell: (r) => r.values.pir.toFixed(1),
  },
];

/**
 * Splits per game. Full (Stats tab): venue, result, role, opponent and
 * months, every column from `lg`, G, PTS, AST and PIR below it; a group
 * with fewer than two rows says nothing new and is left out. Compact
 * (Overview): home/away and wins/losses, G, PTS, AST, PIR.
 */
export function SplitsTable({
  splits,
  compact = false,
}: {
  splits: PlayerSplits;
  /** Only home/away and wins/losses (the Overview's short version). */
  compact?: boolean;
}) {
  const groups = compact
    ? [
        { title: "Venue", rows: splits.venue },
        { title: "Result", rows: splits.result },
      ].filter((g) => g.rows.length > 0)
    : [
        { title: "Venue", rows: splits.venue },
        { title: "Result", rows: splits.result },
        { title: "Role", rows: splits.role },
        { title: "Opponent", rows: splits.opponent },
        { title: "Month", rows: splits.months },
      ].filter((g) => g.rows.length > 1);
  const columns = compact ? SPLIT_COLUMNS.filter((c) => !c.wide) : SPLIT_COLUMNS;
  // Wide columns only from lg in the full table.
  const show = (c: SplitColumn) => (c.wide ? "max-lg:hidden" : "");
  const id = compact ? "splits-short-heading" : "splits-heading";

  return (
    <section
      aria-labelledby={id}
      className={`space-y-4 rounded-lg bg-paper p-5 ring-1 ring-line ${
        compact ? "sm:p-6" : "sm:p-8"
      }`}
    >
      <h2 id={id} className="font-display text-2xl leading-none font-extrabold uppercase">
        Splits
      </h2>
      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">Not enough games to split yet.</p>
      ) : (
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Splits, per game</caption>
          <thead className="font-display text-[13px] font-semibold text-ink-muted">
            <tr>
              <th scope="col" className="border-b border-line py-2 text-left">
                <span className="sr-only">Split</span>
              </th>
              {columns.map((c) => (
                <th
                  key={c.header}
                  scope="col"
                  className={`border-b border-line px-2 py-2 text-right ${show(c)} ${
                    c.header === "PIR" ? "bg-accent-soft text-ink" : ""
                  }`}
                >
                  <abbr title={c.title} className="no-underline">
                    {c.header}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.title}>
              {!compact && (
                <tr>
                  <th
                    scope="colgroup"
                    colSpan={columns.length + 1}
                    className="border-b border-line bg-canvas px-1 pt-3 pb-1.5 text-left font-display text-sm font-bold tracking-wide text-ink-muted uppercase"
                  >
                    {g.title}
                  </th>
                </tr>
              )}
              {g.rows.map((s) => (
                <tr key={s.key}>
                  <th
                    scope="row"
                    className="border-b border-line py-2 pr-2 text-left font-semibold whitespace-nowrap"
                  >
                    {s.label}
                  </th>
                  {columns.map((c) => (
                    <td
                      key={c.header}
                      className={`border-b border-line px-2 py-2 text-right whitespace-nowrap tabular-nums ${show(c)} ${
                        c.header === "PIR"
                          ? "bg-accent-soft font-display text-base font-bold"
                          : c.header === "G" || c.header === "MIN"
                            ? "text-ink-muted"
                            : ""
                      }`}
                    >
                      {c.cell(s.row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      )}
    </section>
  );
}
