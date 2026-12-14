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
import {
  type LeagueRank,
  type PlayerSplits,
  RANK_LIMIT,
  type RankKey,
  type SeasonRanks,
  type Split,
} from "@/lib/stats/playerView";

import { ClubName } from "@/components/players/log/GameLogTable";
import { VenueIcon } from "@/components/players/log/VenueIcon";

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

/**
 * A league rank beside a number: "#4", or with the field "#47 / 180". The
 * top 30 stand out in orange, the rest are quiet. Read as "47th of 180 in
 * the league".
 */
export function Rank({
  rank,
  withField = false,
}: {
  rank: LeagueRank | undefined;
  /** Show how many players qualify ("/ 180"). */
  withField?: boolean;
}) {
  if (rank == null) return null;
  const top = rank.rank <= RANK_LIMIT;
  return (
    <span
      className={`ml-1.5 rounded-sm px-1 py-px font-display text-xs font-bold whitespace-nowrap tabular-nums ${
        top ? "bg-accent-soft text-accent-ink" : "bg-canvas text-ink-muted"
      }`}
    >
      <span aria-hidden>
        #{rank.rank}
        {withField && <span className="font-semibold"> / {rank.of}</span>}
      </span>
      <span className="sr-only">
        , {ordinal(rank.rank)}
        {withField && ` of ${rank.of}`} in the league
      </span>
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
                            <Rank rank={ranks[item.rank]} withField />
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
            <span className="font-display font-bold text-accent-ink">#47 / 180</span> is
            his place in the league per game, out of the players who qualify: at least
            half the games of the busiest player, and for a percentage enough attempts per
            game. The top 30 are in orange.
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

type SplitView = "basic" | "shooting";

type SplitColumn = {
  header: string;
  title: string;
  cell: (row: StatRow) => string;
  /** The phone's group of columns. */
  view: SplitView;
  /** In the Overview's short table. */
  short?: boolean;
};

/**
 * Below `lg` every number column is 34 px (40 px from 360 px), five per
 * group, so the label column always has at least ~84 px and its text is
 * never cut; the numbers are a size smaller on a 320 px phone.
 */
const NUMBER_COL = "max-lg:w-[2.125rem] max-lg:min-[360px]:w-10";

const pctCell = (pct: number | null) => (pct == null ? "—" : pct.toFixed(1));

const SPLIT_COLUMNS: SplitColumn[] = [
  {
    header: "G",
    title: "Games played",
    cell: (r) => String(r.games),
    view: "basic",
    short: true,
  },
  {
    header: "MIN",
    title: "Minutes",
    cell: (r) => formatMinutes(r.values.seconds),
    view: "shooting",
  },
  {
    header: "PTS",
    title: "Points",
    cell: (r) => r.values.points.toFixed(1),
    view: "basic",
    short: true,
  },
  {
    header: "REB",
    title: "Rebounds",
    cell: (r) => r.values.rebounds.toFixed(1),
    view: "basic",
    short: true,
  },
  {
    header: "AST",
    title: "Assists",
    cell: (r) => r.values.assists.toFixed(1),
    view: "basic",
    short: true,
  },
  {
    header: "2FG%",
    title: "Two-point percentage",
    cell: (r) => pctCell(r.twoPct),
    view: "shooting",
  },
  {
    header: "3FG%",
    title: "Three-point percentage",
    cell: (r) => pctCell(r.threePct),
    view: "shooting",
  },
  {
    header: "FT%",
    title: "Free throw percentage",
    cell: (r) => pctCell(r.ftPct),
    view: "shooting",
  },
  {
    header: "+/−",
    title: "Plus-minus",
    cell: (r) => (r.values.plusMinus > 0 ? "+" : "") + r.values.plusMinus.toFixed(1),
    view: "shooting",
  },
  // Last, after the shooting columns from lg; it closes Basic below lg.
  {
    header: "PIR",
    title: "Performance index rating",
    cell: (r) => r.values.pir.toFixed(1),
    view: "basic",
    short: true,
  },
];

const SPLIT_VIEWS: { value: SplitView; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "shooting", label: "Shooting" },
];

/** A split's label; home and away with their icon. */
function SplitLabel({ split }: { split: Split }) {
  if (/^\d{4}-\d{2}$/.test(split.key)) {
    // A month: "Nov 2026" on a phone.
    const [month, year] = split.label.split(" ");
    return (
      <>
        <span className="sm:hidden">
          {month.slice(0, 3)} {year}
        </span>
        <span className="max-sm:hidden">{split.label}</span>
      </>
    );
  }
  if (split.key !== "home" && split.key !== "away") return <>{split.label}</>;
  return (
    <span className="flex items-center gap-1.5">
      <VenueIcon home={split.key === "home"} />
      <span aria-hidden>{split.label}</span>
    </span>
  );
}

/**
 * Splits per game. Full (Stats tab): venue, result, role, opponent and
 * months; every column from `lg`, below it a Basic / Shooting switch as in
 * the box score (fixed widths, no sideways scroll). A group with fewer than
 * two rows says nothing new and is left out. Compact (Overview): home/away
 * and wins/losses with G, PTS, REB, AST and PIR.
 */
export function SplitsTable({
  splits,
  compact = false,
}: {
  splits: PlayerSplits;
  /** Only home/away and wins/losses (the Overview's short version). */
  compact?: boolean;
}) {
  const [view, setView] = useState<SplitView>("basic");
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
  const columns = compact ? SPLIT_COLUMNS.filter((c) => c.short) : SPLIT_COLUMNS;
  // Below lg only the chosen group; from lg every column.
  const show = (c: SplitColumn) => (compact || c.view === view ? "" : "max-lg:hidden");
  const phoneColumns = columns.filter((c) => c.view === view).length;
  const id = compact ? "splits-short-heading" : "splits-heading";

  return (
    <section
      aria-labelledby={id}
      // p-4 on a phone: at 320 px the label column keeps ~86 px.
      className={`space-y-4 rounded-lg bg-paper ring-1 ring-line ${
        compact ? "p-5 sm:p-6" : "p-4 sm:p-8"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={id}
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Splits
        </h2>
        {!compact && (
          <div className="lg:hidden">
            <Segmented
              label="Columns"
              value={view}
              options={SPLIT_VIEWS}
              onChange={setView}
            />
          </div>
        )}
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-ink-muted">Not enough games to split yet.</p>
      ) : (
        <table
          className={`w-full border-separate border-spacing-0 text-[13px] sm:text-sm ${
            compact ? "" : "max-lg:table-fixed"
          }`}
        >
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
                  // Widths on the header cells, not <col>: a fixed table still counts
                  // a hidden <col>, a hidden cell it does not.
                  className={`border-b border-line px-0.5 py-2 text-right sm:px-2 ${compact ? "" : NUMBER_COL} ${show(c)} ${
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
                  {/* A colspan makes columns even over hidden cells, so one title
                      per layout: the phone's group, or every column. */}
                  <th
                    scope="colgroup"
                    colSpan={phoneColumns + 1}
                    className="border-b border-line bg-canvas px-1 pt-3 pb-1.5 text-left font-display text-sm font-bold tracking-wide text-ink-muted uppercase lg:hidden"
                  >
                    {g.title}
                  </th>
                  <th
                    scope="colgroup"
                    colSpan={columns.length + 1}
                    className="border-b border-line bg-canvas px-1 pt-3 pb-1.5 text-left font-display text-sm font-bold tracking-wide text-ink-muted uppercase max-lg:hidden"
                  >
                    {g.title}
                  </th>
                </tr>
              )}
              {g.rows.map((s) => (
                <tr key={s.key}>
                  <th
                    scope="row"
                    className="border-b border-line py-2 pr-1 text-left font-semibold whitespace-nowrap"
                  >
                    <SplitLabel split={s} />
                  </th>
                  {columns.map((c) => (
                    <td
                      key={c.header}
                      className={`border-b border-line px-0.5 py-2 text-right whitespace-nowrap tabular-nums max-[359px]:text-[11px] sm:px-2 ${show(c)} ${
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
