import Link from "next/link";
import type { ReactNode } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { STICKY_CELL } from "@/components/ui/tableStyles";
import {
  formatPct,
  formatRecord,
  formatStreak,
  recentForm,
  type Result,
  type StandingRow,
} from "@/lib/stats/standings";

/** Last place of each zone (EuroLeague format). */
const PLAYOFFS_LAST = 6;
const PLAY_IN_LAST = 10;

/** Column groups of the full table on a phone (below `lg`), one at a time. */
export type StandingsGroup = "basic" | "points" | "form";

export const STANDINGS_GROUPS: { value: StandingsGroup; label: string }[] = [
  { value: "basic", label: "Basic" },
  { value: "points", label: "Points" },
  { value: "form", label: "Form" },
];

/** A column of the full table; the /standings views pass their own (`columns`). */
export type StandingsColumn = {
  header: ReactNode;
  /** React key (the header may be markup). */
  key?: string;
  title: string;
  cell: (row: StandingRow) => ReactNode;
  /** Tooltip of the cell. */
  cellTitle?: (row: StandingRow) => string;
  className?: string;
  /** Phone groups that show this column (ignored for `columns`: all shown). */
  groups: StandingsGroup[];
  /** Width on a phone (fixed table below `lg`), a full `max-lg:` class so Tailwind sees it. */
  width: string;
  /** Extra classes on the header and every cell, e.g. hiding the column on a 320px phone. */
  narrow?: string;
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const lastTen = (results: Result[]) =>
  formatRecord({
    wins: results.filter((r) => r === "W").length,
    losses: results.filter((r) => r === "L").length,
  });

/**
 * Same order as the official table on euroleague.net, plus the streak and
 * the last five. The overtime record has no column: it is the tooltip of GP.
 */
const FULL: StandingsColumn[] = [
  {
    header: "GP",
    title: "Games played (hover a number for the overtime record)",
    cell: (r) => r.played,
    cellTitle: (r) => `Overtime games: ${formatRecord(r.overtime)}`,
    className: "text-ink-muted",
    groups: ["basic"],
    width: "max-lg:w-6 max-[389px]:w-[1.375rem]!",
    // Every club has played about as many games: under 360px the name gets the room
    narrow: "max-[359px]:hidden",
  },
  {
    header: "W",
    title: "Wins",
    cell: (r) => r.wins,
    className: "font-display text-base font-bold",
    groups: ["basic"],
    width: "max-lg:w-6",
  },
  {
    header: "L",
    title: "Losses",
    cell: (r) => r.losses,
    className: "font-display text-base font-bold text-ink-muted",
    groups: ["basic"],
    width: "max-lg:w-6",
  },
  {
    header: "PCT",
    title: "Winning percentage",
    cell: formatPct,
    groups: ["points"],
    width: "max-lg:w-12",
  },
  {
    header: "PTS+",
    title: "Points scored (overtime not counted)",
    cell: (r) => r.pointsFor,
    groups: ["points"],
    width: "max-lg:w-14",
  },
  {
    header: "PTS−",
    title: "Points allowed (overtime not counted)",
    cell: (r) => r.pointsAgainst,
    groups: ["points"],
    width: "max-lg:w-14",
  },
  {
    header: "+/−",
    title: "Point difference (overtime not counted)",
    cell: (r) => {
      const diff = r.pointsFor - r.pointsAgainst;
      return (
        <span className={diff > 0 ? "text-win" : diff < 0 ? "text-loss" : ""}>
          {signed(diff)}
        </span>
      );
    },
    className: "font-semibold",
    groups: ["basic", "points"],
    width: "max-lg:w-10 max-[389px]:w-9!",
  },
  {
    header: "H",
    title: "Home record",
    cell: (r) => formatRecord(r.home),
    groups: ["form"],
    width: "max-lg:w-12",
  },
  {
    header: "A",
    title: "Away record",
    cell: (r) => formatRecord(r.away),
    groups: ["form"],
    width: "max-lg:w-12",
  },
  {
    header: "L10",
    title: "Record in the last 10 games",
    cell: (r) => lastTen(r.lastTen),
    groups: ["form"],
    width: "max-lg:w-12",
  },
  {
    header: "STR",
    title: "Current streak: W9 = nine wins in a row",
    cell: (r) => (
      <span
        className={
          r.streak?.result === "W"
            ? "text-win"
            : r.streak
              ? "text-loss"
              : "text-ink-faint"
        }
      >
        {formatStreak(r.streak)}
      </span>
    ),
    className: "font-semibold",
    groups: ["form"],
    width: "max-lg:w-11",
  },
  {
    header: "Last 5",
    title: "Last five games, newest on the right",
    cell: (r) => <FormMarks results={recentForm(r.lastTen)} compact="mobile" />,
    groups: ["basic"],
    // five 14 px marks 2 px apart (78 px) and the cell padding; under 360px
    // five 12 px marks 1 px apart (64 px), so full club names fit
    width: "max-lg:w-[5.625rem] max-[389px]:w-[5.25rem]! max-[359px]:w-[4.375rem]!",
  },
];

/** "7-3" in one column, for the compact table. */
const COMPACT: StandingsColumn[] = [
  {
    header: "W-L",
    title: "Wins and losses",
    cell: (r) => formatRecord(r),
    className: "font-display text-base font-bold",
    groups: [],
    width: "",
  },
  {
    header: "Last 5",
    title: "Last five games, newest on the right",
    cell: (r) => <FormMarks results={recentForm(r.lastTen)} compact />,
    groups: [],
    width: "",
  },
];

function zoneOf(rank: number): "playoffs" | "playin" | null {
  if (rank <= PLAYOFFS_LAST) return "playoffs";
  if (rank <= PLAY_IN_LAST) return "playin";
  return null;
}

/**
 * League table. The club column stays put while the numbers scroll sideways
 * if they ever have to.
 *
 * - Full (`/standings`, the club page): every column from `lg` (fits a
 *   1280 px screen next to the Stats menu); below `lg` only the columns of
 *   `group` in a fixed-width table that never scrolls, the club name cut
 *   with "…" when it does not fit.
 * - `compact` (home page, games pages, club overview): W-L and the last five,
 *   the change of place under the rank; under 360px it drops the crests.
 *
 * `zones` (the real table, on by default) marks places 1-6 and 7-10 with a
 * colored bar on the left edge, a line under 6th and 10th and a legend. The
 * home and away tables turn it off. `highlight` marks one club, or several
 * (both clubs of a game).
 */
export function StandingsTable({
  rows,
  highlight,
  compact = false,
  limit,
  offset = 0,
  group = "basic",
  zones = true,
  caption = "Regular season standings. Places 1-6 go to the playoffs, 7-10 to the play-in.",
  columns: custom,
  scroll = false,
}: {
  rows: StandingRow[];
  highlight?: string | string[];
  compact?: boolean;
  limit?: number;
  /** `rows` start this many places down the table (a slice around one club). */
  offset?: number;
  /** Columns shown on a phone (full table only). */
  group?: StandingsGroup;
  zones?: boolean;
  caption?: string;
  /** Columns instead of the standard ones (full table only), all shown on a phone. */
  columns?: StandingsColumn[];
  /**
   * Below `lg` the table keeps its natural width and scrolls sideways inside
   * the card (club column sticky) instead of fitting the screen.
   */
  scroll?: boolean;
}) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const columns = compact ? COMPACT : (custom ?? FULL);
  const highlighted = new Set(
    highlight == null ? [] : Array.isArray(highlight) ? highlight : [highlight],
  );
  /** Hides a column of another phone group below `lg`. */
  const hidden = (c: StandingsColumn) =>
    compact || custom || c.groups.includes(group) ? "" : "max-lg:hidden";
  /** Side padding of a number cell; tighter on a phone and in the compact table. */
  const pad = (last: boolean) =>
    compact
      ? last
        ? "pr-3 pl-1"
        : "px-1.5"
      : last
        ? "pr-2 pl-1 max-[389px]:pr-1 max-[389px]:pl-0.5 lg:pr-4 lg:pl-2"
        : "px-1 max-[389px]:px-0.5 lg:px-2";
  const visible = columns.filter((c) => !hidden(c));
  const lastPhone = visible.at(-1);

  return (
    <div className="overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {/* relative: keeps the absolutely positioned sr-only text inside the scroller,
          otherwise it escapes and widens the page */}
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table
          className={`w-full border-separate border-spacing-0 text-sm ${
            compact
              ? "table-fixed"
              : scroll
                ? "min-w-max"
                : "max-lg:table-fixed lg:min-w-max"
          }`}
        >
          <caption className="sr-only">{caption}</caption>
          {compact && (
            <colgroup>
              <col />
              {/* "12-3" / five 16px marks: the club column takes the rest */}
              <col className="w-12" />
              <col className="w-[6.5rem] max-[359px]:w-[5.75rem]" />
            </colgroup>
          )}
          <thead className="font-display text-[13px] font-semibold text-ink-muted">
            <tr>
              <th
                scope="col"
                className={`${STICKY_CELL} border-b border-line bg-paper py-2.5 text-left ${
                  compact
                    ? "pr-2 pl-3"
                    : "pr-2 pl-3 max-[389px]:pr-1.5 max-[389px]:pl-2.5 lg:pr-3 lg:pl-4"
                }`}
              >
                Club
              </th>
              {columns.map((c, i) => (
                <th
                  key={c.key ?? String(c.header)}
                  scope="col"
                  className={`border-b border-line py-2.5 text-right ${hidden(c)} ${c.narrow ?? ""} ${
                    compact ? "" : c.width
                  } ${pad(compact ? i === columns.length - 1 : c === lastPhone)} ${
                    !compact && i === columns.length - 1 ? "lg:pr-4" : ""
                  }`}
                >
                  <abbr title={c.title} className="no-underline">
                    {c.header}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => {
              const rank = offset + i + 1;
              const isLast = i === shown.length - 1;
              const isHighlighted = highlighted.has(row.team.code);
              const zone = zones ? zoneOf(rank) : null;
              // Borders live on the cells (border-separate keeps the sticky column clean).
              const line =
                isLast || !zones
                  ? isLast
                    ? ""
                    : "border-b border-line"
                  : rank === PLAYOFFS_LAST
                    ? "border-b-2 border-b-zone-playoffs"
                    : rank === PLAY_IN_LAST
                      ? "border-b-2 border-dashed border-b-zone-playin"
                      : "border-b border-line";
              const background = isHighlighted
                ? "bg-accent-soft"
                : "bg-paper group-hover/row:bg-canvas";
              return (
                <tr key={row.team.code} className="group/row">
                  <th
                    scope="row"
                    className={`${STICKY_CELL} ${line} ${background} py-2 text-left font-normal ${
                      compact
                        ? "pr-2 pl-3"
                        : "pr-2 pl-3 max-[389px]:pr-1.5 max-[389px]:pl-2.5 lg:pr-3 lg:pl-4"
                    }`}
                  >
                    {zone && (
                      <span
                        aria-hidden
                        className={`absolute inset-y-0 left-0 w-[3px] ${
                          zone === "playoffs" ? "bg-zone-playoffs" : "bg-zone-playin"
                        }`}
                      />
                    )}
                    <span
                      className={`flex min-w-0 items-center ${
                        compact ? "gap-1.5" : "gap-1.5 lg:gap-2"
                      }`}
                    >
                      {compact ? (
                        // The change of place sits under the rank: no extra width
                        <span className="flex w-5 shrink-0 flex-col items-center gap-0.5">
                          <span className="font-display text-base leading-none font-bold text-ink-muted tabular-nums">
                            {rank}
                          </span>
                          <RankChange change={row.change} compact />
                        </span>
                      ) : (
                        <>
                          {/* Phone: the change under the rank, like the compact table */}
                          <span className="flex w-5 shrink-0 flex-col items-center gap-0.5 max-[389px]:w-4 lg:hidden">
                            <span className="font-display text-base leading-none font-bold text-ink-muted tabular-nums">
                              {rank}
                            </span>
                            <RankChange change={row.change} compact />
                          </span>
                          <span className="hidden w-5 text-right font-display text-lg font-bold text-ink-muted tabular-nums lg:block">
                            {rank}
                          </span>
                          <span className="hidden lg:contents">
                            <RankChange change={row.change} />
                          </span>
                        </>
                      )}
                      <Link
                        href={`/teams/${row.team.code.toLowerCase()}`}
                        title={row.team.shortName}
                        className={`flex min-w-0 items-center hover:text-accent-ink ${
                          compact ? "gap-1.5" : "gap-1.5 lg:gap-2"
                        } ${isHighlighted ? "font-bold" : "font-semibold"}`}
                      >
                        <ClubCrest
                          team={row.team}
                          width={48}
                          // Under 360px (a 320px phone) the crest goes, so names keep the room
                          className={
                            compact
                              ? "size-5 max-[359px]:hidden"
                              : "size-5 max-[359px]:hidden lg:size-6"
                          }
                        />
                        <span
                          className={`min-w-0 truncate ${
                            // Phone: the condensed face keeps whole names next to five columns
                            compact
                              ? ""
                              : "max-[359px]:text-sm max-lg:font-display max-lg:text-[15px]"
                          }`}
                        >
                          {row.team.shortName}
                        </span>
                      </Link>
                    </span>
                  </th>
                  {columns.map((c, j) => (
                    <td
                      key={c.key ?? String(c.header)}
                      title={c.cellTitle?.(row)}
                      className={`py-2.5 text-right whitespace-nowrap tabular-nums ${hidden(c)} ${c.narrow ?? ""} ${pad(
                        compact ? j === columns.length - 1 : c === lastPhone,
                      )} ${!compact && j === columns.length - 1 ? "lg:pr-4" : ""} ${line} ${
                        isHighlighted ? "bg-accent-soft" : "group-hover/row:bg-canvas"
                      } ${c.className ?? ""}`}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {zones && <ZoneLegend />}
    </div>
  );
}

/** Places gained or lost since the previous round. */
function RankChange({
  change,
  compact = false,
}: {
  change: number | null;
  /** Tiny, under the rank. */
  compact?: boolean;
}) {
  // null: no previous round to compare with (round 1, home and away tables)
  if (change == null) return compact ? null : <span className="w-7" aria-hidden />;
  if (change === 0) {
    return (
      <span
        className={`text-center text-ink-faint ${compact ? "text-[10px] leading-none" : "w-7 text-xs"}`}
      >
        <span aria-hidden>–</span>
        <span className="sr-only">No change since the previous round</span>
      </span>
    );
  }
  const up = change > 0;
  const places = Math.abs(change);
  return (
    <span
      className={`flex items-center gap-0.5 font-semibold tabular-nums ${
        compact ? "text-[10px] leading-none" : "w-7 text-xs"
      } ${up ? "text-win" : "text-loss"}`}
    >
      <svg
        viewBox="0 0 8 8"
        className={`fill-current ${compact ? "size-1.5" : "size-2"}`}
        aria-hidden
      >
        <path d={up ? "M4 1l3.5 6h-7z" : "M4 7L.5 1h7z"} />
      </svg>
      <span aria-hidden>{places}</span>
      <span className="sr-only">
        {up ? "Up" : "Down"} {places} {places === 1 ? "place" : "places"} since the
        previous round
      </span>
    </span>
  );
}

function ZoneLegend() {
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-3.5 w-[3px] rounded-full bg-zone-playoffs" aria-hidden />{" "}
        Playoffs (1-6)
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3.5 w-[3px] rounded-full bg-zone-playin" aria-hidden /> Play-in
        (7-10)
      </span>
    </p>
  );
}

/** Last results as solid W/L squares, the newest on the right (also the club header). */
export function FormMarks({
  results,
  compact = false,
}: {
  results: Result[];
  /**
   * true: 16px marks, so the compact table fits a 320px phone.
   * "mobile": 14px marks below `lg` (the full table's phone groups, 12px under
   * 360px), 20px from `lg`.
   */
  compact?: boolean | "mobile";
}) {
  if (results.length === 0) return <span className="text-ink-faint">–</span>;
  const size =
    compact === "mobile"
      ? "size-3.5 text-[10px] max-[359px]:size-3 max-[359px]:text-[9px] lg:size-5 lg:text-[13px]"
      : compact
        ? "size-4 text-[11px] max-[359px]:size-3.5"
        : "size-5 text-[13px]";
  const gap =
    compact === "mobile"
      ? "gap-0.5 max-[359px]:gap-px lg:gap-[3px]"
      : compact
        ? "gap-0.5"
        : "gap-[3px]";
  return (
    <span className={`inline-flex align-middle ${gap}`}>
      {results.map((r, i) => (
        <span
          key={i}
          aria-hidden
          // Solid marks, white letter: form-win / form-loss keep 4.5:1 in both themes.
          className={`flex items-center justify-center rounded-[4px] font-display leading-none font-bold text-white ${size} ${
            r === "W" ? "bg-form-win" : "bg-form-loss"
          }`}
        >
          {r}
        </span>
      ))}
      <span className="sr-only">
        {`${results.map((r) => (r === "W" ? "win" : "loss")).join(", ")} (newest last)`}
      </span>
    </span>
  );
}
