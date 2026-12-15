"use client";

import { useState } from "react";

import { VenueIcon } from "@/components/players/log/VenueIcon";
import { Segmented } from "@/components/ui/Segmented";
import type { StatMode } from "@/lib/stats/boxScore";
import {
  BIG_MARGIN,
  CLOSE_MARGIN,
  type TeamSplit,
  type TeamSplitGroup,
  type TeamStatSection,
} from "@/lib/stats/teamView";

import { ClubRankBar, ClubRankLabel } from "./ClubRankBar";
import { formatTeamStat } from "./statFormat";

const MODES: { value: StatMode; label: string }[] = [
  { value: "averages", label: "Per game" },
  { value: "totals", label: "Totals" },
];

/**
 * The Stats tab: the club's season in three sections, per game or totals
 * (both computed on the server, the switch only picks one), each line with
 * its place in the league and a bar; then home/away and opponent splits.
 */
export function TeamStatsTab({
  seasonLabel,
  sections,
  games,
  splits,
}: {
  seasonLabel: string;
  sections: Record<StatMode, TeamStatSection[]>;
  /** Played games. */
  games: number;
  splits: TeamSplitGroup[];
}) {
  const [mode, setMode] = useState<StatMode>("averages");
  const shown = sections[mode];

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="team-stats-heading"
        className="space-y-6 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="team-stats-heading"
              className="font-display text-2xl leading-none font-extrabold uppercase"
            >
              Season stats
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {seasonLabel} season, {mode === "averages" ? "per game" : "totals"}, {games}{" "}
              {games === 1 ? "game" : "games"} played
            </p>
          </div>
          <Segmented label="Show" value={mode} options={MODES} onChange={setMode} />
        </div>

        {/* General and Shooting on the left, Other on the right: 8 and 9 rows. */}
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
          {[shown.slice(0, 2), shown.slice(2)].map((column, c) => (
            <div key={c} className="space-y-6">
              {column.map((s) => (
                <div key={s.id}>
                  <h3 className="border-b-2 border-accent pb-1 font-display text-lg font-bold uppercase">
                    {s.title}
                  </h3>
                  <dl className="divide-y divide-line">
                    {s.lines.map((line) => {
                      const { value, madeAttempted } = formatTeamStat(line, mode);
                      return (
                        <div key={line.key} className="space-y-1.5 py-2">
                          <div className="flex items-baseline justify-between gap-3">
                            <dt className="min-w-0 text-sm text-ink-muted">
                              <abbr
                                title={line.title}
                                className="font-semibold text-ink no-underline"
                              >
                                {line.label}
                              </abbr>{" "}
                              <span className="max-sm:hidden">{line.title}</span>
                              {line.lowerIsBetter && (
                                <span className="text-xs text-ink-faint">
                                  {" "}
                                  (fewer is better)
                                </span>
                              )}
                            </dt>
                            <dd className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
                              {madeAttempted && (
                                <span className="text-sm font-semibold text-ink-muted tabular-nums">
                                  {madeAttempted}
                                  <span className="sr-only"> made-attempted,</span>
                                </span>
                              )}
                              <span className="font-display text-lg font-bold tabular-nums">
                                {value}
                              </span>
                              <ClubRankLabel rank={line.rank} />
                            </dd>
                          </div>
                          <ClubRankBar rank={line.rank} />
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="text-xs text-ink-muted">
          <span className="font-display font-bold text-accent-ink">#7 / 20</span> is the
          club&apos;s place in the league per game (shooting: by percentage), the longer
          the bar the better. Points come from final scores, the rest from box scores.
        </p>
      </section>

      <TeamSplitsTable splits={splits} />
    </div>
  );
}

/** Phone labels: the group title above says what the split is. */
const SHORT_LABELS: Record<string, string> = {
  top: "1–6",
  mid: "7–10",
  low: "11–20",
  close: "Close",
  big: "Big",
  overtime: "OT",
};

function SplitLabel({ split }: { split: TeamSplit }) {
  if (split.key === "home" || split.key === "away") {
    return (
      <span className="inline-flex items-center gap-1.5">
        <VenueIcon home={split.key === "home"} />
        <span aria-hidden>{split.label}</span>
      </span>
    );
  }
  // A month: "Nov 2026" on a phone.
  const short = /^\d{4}-\d{2}$/.test(split.key)
    ? `${split.label.slice(0, 3)} ${split.label.split(" ")[1]}`
    : SHORT_LABELS[split.key];
  if (!short) return <>{split.label}</>;
  return (
    <>
      <span aria-hidden className="sm:hidden">
        {short}
      </span>
      <span className="max-sm:sr-only">{split.label}</span>
    </>
  );
}

type SplitColumn = {
  header: string;
  title: string;
  cell: (s: TeamSplit) => string;
  className?: string;
};

const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;

/** Win% only from 390 px: below it the label column keeps its room. */
const SPLIT_COLUMNS: SplitColumn[] = [
  {
    header: "W-L",
    title: "Wins and losses",
    cell: (s) => `${s.wins}-${s.losses}`,
    className: "font-display text-base font-bold",
  },
  {
    header: "Win%",
    title: "Win percentage",
    cell: (s) => `${Number(s.winPct.toFixed(1))}%`,
    className: "max-[389px]:hidden",
  },
  { header: "PTS", title: "Points scored per game", cell: (s) => s.pointsFor.toFixed(1) },
  {
    header: "OPP",
    title: "Points allowed per game",
    cell: (s) => s.pointsAgainst.toFixed(1),
  },
  {
    header: "+/-",
    title: "Point difference per game",
    cell: (s) => signed(s.pointsFor - s.pointsAgainst),
    className: "font-semibold",
  },
];

/**
 * Record, win percentage and points per game (final scores) by venue,
 * opponent's place in the table, margin, overtime, recent games and month.
 * Fixed widths: nothing scrolls sideways on a phone.
 */
function TeamSplitsTable({ splits }: { splits: TeamSplitGroup[] }) {
  const num =
    "border-b border-line px-1 py-2 text-right whitespace-nowrap tabular-nums sm:px-2";

  return (
    <section
      aria-labelledby="team-splits-heading"
      className="space-y-4 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-8"
    >
      <div>
        <h2
          id="team-splits-heading"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Splits
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Final scores, points per game. Close: {CLOSE_MARGIN} points or fewer, big:{" "}
          {BIG_MARGIN} or more.
        </p>
      </div>
      {splits.length === 0 ? (
        <p className="text-sm text-ink-muted">Not enough games to split yet.</p>
      ) : (
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] sm:text-sm">
          <caption className="sr-only">Splits, points per game</caption>
          <thead className="font-display text-[13px] font-semibold text-ink-muted">
            <tr>
              <th scope="col" className="border-b border-line py-2 text-left">
                <span className="sr-only">Split</span>
              </th>
              {SPLIT_COLUMNS.map((c) => (
                <th
                  key={c.header}
                  scope="col"
                  className={`border-b border-line px-1 py-2 text-right sm:w-20 sm:px-2 ${
                    c.header === "OPP" || c.header === "PTS" ? "w-11" : "w-12"
                  } ${c.className?.includes("hidden") ? c.className : ""}`}
                >
                  <abbr title={c.title} className="no-underline">
                    {c.header}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          {splits.map((g) => (
            <tbody key={g.id}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={SPLIT_COLUMNS.length}
                  className="border-b border-line bg-canvas px-1 pt-3 pb-1.5 text-left font-display text-sm font-bold tracking-wide text-ink-muted uppercase"
                >
                  {g.title}
                </th>
                {/* One cell for the Win% column, hidden with it: a narrow
                    phone then has one column less, not an empty one. */}
                <td
                  aria-hidden
                  className="border-b border-line bg-canvas max-[389px]:hidden"
                />
              </tr>
              {g.rows.map((s) => {
                const diff = s.pointsFor - s.pointsAgainst;
                return (
                  <tr key={s.key}>
                    <th
                      scope="row"
                      className="truncate border-b border-line py-2 pr-1 text-left font-semibold whitespace-nowrap"
                    >
                      <SplitLabel split={s} />
                      <span className="ml-1.5 text-xs font-normal text-ink-faint max-sm:hidden">
                        {s.games} {s.games === 1 ? "game" : "games"}
                      </span>
                    </th>
                    {SPLIT_COLUMNS.map((c) => (
                      <td
                        key={c.header}
                        className={`${num} ${c.className ?? ""} ${
                          c.header === "+/-"
                            ? diff > 0
                              ? "text-win"
                              : diff < 0
                                ? "text-loss"
                                : ""
                            : ""
                        }`}
                      >
                        {c.cell(s)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
    </section>
  );
}
