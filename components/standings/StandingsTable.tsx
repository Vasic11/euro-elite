import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { STICKY_CELL } from "@/components/ui/tableStyles";
import {
  formatRecord,
  formatWinPct,
  recentForm,
  type Result,
  type StandingRow,
} from "@/lib/stats/standings";

/** Last place of each zone; a line under it marks the cut (EuroLeague format). */
const PLAYOFFS_LAST = 6;
const PLAY_IN_LAST = 10;

type Column = {
  header: string;
  title: string;
  cell: (row: StandingRow) => React.ReactNode;
  className?: string;
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const lastTen = (results: Result[]) =>
  formatRecord({
    wins: results.filter((r) => r === "W").length,
    losses: results.filter((r) => r === "L").length,
  });

const W: Column = {
  header: "W",
  title: "Wins",
  cell: (r) => r.wins,
  className: "font-display text-base font-bold",
};
const L: Column = {
  header: "L",
  title: "Losses",
  cell: (r) => r.losses,
  className: "font-display text-base font-bold text-ink-muted",
};
const DIFF: Column = {
  header: "+/-",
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
};

/** The same columns as the official table on euroleague.net. */
const FULL: Column[] = [
  {
    header: "GP",
    title: "Games played",
    cell: (r) => r.played,
    className: "text-ink-muted",
  },
  W,
  L,
  { header: "Win%", title: "Win percentage", cell: formatWinPct },
  {
    header: "PTS+",
    title: "Points scored (overtime not counted)",
    cell: (r) => r.pointsFor,
  },
  {
    header: "PTS-",
    title: "Points allowed (overtime not counted)",
    cell: (r) => r.pointsAgainst,
  },
  DIFF,
  { header: "H", title: "Home record", cell: (r) => formatRecord(r.home) },
  { header: "A", title: "Away record", cell: (r) => formatRecord(r.away) },
  {
    header: "OT",
    title: "Record in overtime games",
    cell: (r) => formatRecord(r.overtime),
  },
  {
    header: "L10",
    title: "Record in the last 10 games",
    cell: (r) => lastTen(r.lastTen),
  },
];
/** "7-3" in one column, for the compact table. */
const RECORD: Column = {
  header: "W-L",
  title: "Wins and losses",
  cell: (r) => formatRecord(r),
  className: "font-display text-base font-bold",
};

/** Last five results as small W/L marks, the newest on the right. */
const FORM: Column = {
  header: "Last 5",
  title: "Last five games, newest on the right",
  cell: (r) => <FormMarks results={recentForm(r.lastTen)} compact />,
};

const COMPACT: Column[] = [RECORD, FORM];

/**
 * Side padding of a number column (`NUM_CELL` without its `px-2`). The compact table is tighter, so on a
 * 320px phone its club names keep as much room as possible.
 */
function numPadding(compact: boolean, last: boolean): string {
  if (compact) return last ? "pr-3 pl-1" : "px-1.5";
  return last ? "px-2 pr-4" : "px-2";
}

/**
 * League table. The club column stays put on a phone while the numbers scroll
 * sideways. A solid line under 6th marks the playoff places, a dashed one under
 * 10th the play-in. `compact` (home page, games pages) keeps only W-L and the
 * last five, with the change of place under the rank; it has fixed columns and
 * never scrolls sideways; under 360px it drops the crests so names stay whole.
 * `highlight` marks one club, or several (both clubs of a game).
 */
export function StandingsTable({
  rows,
  highlight,
  compact = false,
  limit,
  offset = 0,
}: {
  rows: StandingRow[];
  highlight?: string | string[];
  compact?: boolean;
  limit?: number;
  /** `rows` start this many places down the table (a slice around one club). */
  offset?: number;
}) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const columns = compact ? COMPACT : FULL;
  const highlighted = new Set(
    highlight == null ? [] : Array.isArray(highlight) ? highlight : [highlight],
  );

  return (
    <div className="overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {/* relative: keeps the absolutely positioned sr-only text inside the scroller,
          otherwise it escapes and widens the page */}
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table
          className={`w-full border-separate border-spacing-0 text-sm ${
            compact ? "table-fixed" : "min-w-max"
          }`}
        >
          <caption className="sr-only">
            Regular season standings. Places 1-6 go to the playoffs, 7-10 to the play-in.
          </caption>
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
                  compact ? "pr-2 pl-3" : "pr-3 pl-4"
                }`}
              >
                Club
              </th>
              {columns.map((c, i) => (
                <th
                  key={c.header}
                  scope="col"
                  className={`border-b border-line py-2.5 text-right ${numPadding(
                    compact,
                    i === columns.length - 1,
                  )}`}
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
              // Borders live on the cells (border-separate keeps the sticky column clean).
              const line = isLast
                ? ""
                : rank === PLAYOFFS_LAST
                  ? "border-b-2 border-b-accent"
                  : rank === PLAY_IN_LAST
                    ? "border-b-2 border-dashed border-b-ink-faint"
                    : "border-b border-line";
              const background = isHighlighted
                ? "bg-accent-soft"
                : "bg-paper group-hover/row:bg-canvas";
              return (
                <tr key={row.team.code} className="group/row">
                  <th
                    scope="row"
                    className={`${STICKY_CELL} ${line} ${background} py-2 text-left font-normal ${
                      compact ? "pr-2 pl-3" : "pr-3 pl-4"
                    }`}
                  >
                    <span
                      className={`flex min-w-0 items-center ${compact ? "gap-1.5" : "gap-2"}`}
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
                          <span className="w-5 text-right font-display text-lg font-bold text-ink-muted tabular-nums">
                            {rank}
                          </span>
                          <RankChange change={row.change} />
                        </>
                      )}
                      <Link
                        href={`/teams/${row.team.code.toLowerCase()}`}
                        title={compact ? row.team.name : undefined}
                        className={`flex min-w-0 items-center hover:text-accent-ink ${
                          compact ? "gap-1.5" : "gap-2"
                        } ${isHighlighted ? "font-bold" : "font-semibold"}`}
                      >
                        <ClubCrest
                          team={row.team}
                          width={48}
                          // Under 360px (a 320px phone) the compact table drops the crest and
                          // shrinks the form marks, so every short name fits uncut
                          className={compact ? "size-5 max-[359px]:hidden" : "size-6"}
                        />
                        {/* Full name on a wide screen, short in the compact table and on a phone */}
                        {compact ? (
                          <span className="min-w-0 truncate">{row.team.shortName}</span>
                        ) : (
                          <>
                            <span className="hidden lg:inline">{row.team.name}</span>
                            <span className="lg:hidden">{row.team.shortName}</span>
                          </>
                        )}
                      </Link>
                    </span>
                  </th>
                  {columns.map((c, j) => (
                    <td
                      key={c.header}
                      className={`py-2.5 text-right whitespace-nowrap tabular-nums ${numPadding(compact, j === columns.length - 1)} ${line} ${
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
      <ZoneLegend />
    </div>
  );
}

/** Places gained or lost since the previous round. */
function RankChange({
  change,
  compact = false,
}: {
  change: number | null;
  /** Tiny, under the rank (compact table). */
  compact?: boolean;
}) {
  // null: no previous round to compare with (round 1)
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
        <span className="w-4 border-t-2 border-accent" aria-hidden /> Playoffs (1-6)
      </span>
      <span className="flex items-center gap-1.5">
        <span className="w-4 border-t-2 border-dashed border-ink-faint" aria-hidden />{" "}
        Play-in (7-10)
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
  /** 16px marks, so the compact table fits a 320px phone. */
  compact?: boolean;
}) {
  if (results.length === 0) return <span className="text-ink-faint">–</span>;
  return (
    <span className={`inline-flex align-middle ${compact ? "gap-0.5" : "gap-[3px]"}`}>
      {results.map((r, i) => (
        <span
          key={i}
          aria-hidden
          // Solid marks, white letter: form-win / form-loss keep 4.5:1 in both themes.
          className={`flex items-center justify-center rounded-[4px] font-display leading-none font-bold text-white ${
            compact ? "size-4 text-[11px] max-[359px]:size-3.5" : "size-5 text-[13px]"
          } ${r === "W" ? "bg-form-win" : "bg-form-loss"}`}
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
