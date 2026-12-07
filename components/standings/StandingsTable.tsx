import Image from "next/image";
import Link from "next/link";

import { NUM_CELL, STICKY_CELL } from "@/components/ui/tableStyles";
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
  cell: (r) => <FormMarks results={recentForm(r.lastTen)} />,
};

const COMPACT: Column[] = [RECORD, FORM];

/**
 * League table. The club column stays put on a phone while the numbers scroll
 * sideways. A solid line under 6th marks the playoff places, a dashed one under
 * 10th the play-in. `compact` (home page) keeps only W-L and the last five,
 * `highlight` marks one club.
 */
export function StandingsTable({
  rows,
  highlight,
  compact = false,
  limit,
}: {
  rows: StandingRow[];
  highlight?: string;
  compact?: boolean;
  limit?: number;
}) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const columns = compact ? COMPACT : FULL;

  return (
    <div className="overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {/* relative: keeps the absolutely positioned sr-only text inside the scroller,
          otherwise it escapes and widens the page */}
      <div className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          <caption className="sr-only">
            Regular season standings. Places 1-6 go to the playoffs, 7-10 to the play-in.
          </caption>
          <thead className="font-display text-[13px] font-semibold text-ink-muted">
            <tr>
              <th
                scope="col"
                className={`${STICKY_CELL} border-b border-line bg-paper py-2.5 pr-3 pl-4 text-left`}
              >
                Club
              </th>
              {columns.map((c, i) => (
                <th
                  key={c.header}
                  scope="col"
                  className={`border-b border-line px-2 py-2.5 text-right ${
                    i === columns.length - 1 ? "pr-4" : ""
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
              const rank = i + 1;
              const isLast = rank === shown.length;
              const isHighlighted = row.team.code === highlight;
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
                    className={`${STICKY_CELL} ${line} ${background} py-2 pr-3 pl-4 text-left font-normal`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="w-5 text-right font-display text-lg font-bold text-ink-muted tabular-nums">
                        {rank}
                      </span>
                      {!compact && <RankChange change={row.change} />}
                      <Link
                        href={`/teams/${row.team.code.toLowerCase()}`}
                        className={`flex items-center gap-2 hover:text-accent-ink ${
                          isHighlighted ? "font-bold" : "font-semibold"
                        }`}
                      >
                        {row.team.crestUrl && (
                          <Image
                            src={row.team.crestUrl}
                            alt=""
                            width={48}
                            height={48}
                            className="h-6 w-6 object-contain"
                          />
                        )}
                        {/* Full name on a wide screen, short in the compact table and on a phone */}
                        {compact ? (
                          row.team.shortName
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
                      className={`${NUM_CELL} ${line} ${
                        isHighlighted ? "bg-accent-soft" : "group-hover/row:bg-canvas"
                      } ${c.className ?? ""} ${j === columns.length - 1 ? "pr-4" : ""}`}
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
function RankChange({ change }: { change: number | null }) {
  if (change == null) return <span className="w-7" aria-hidden />;
  if (change === 0) {
    return (
      <span className="w-7 text-center text-xs text-ink-faint">
        <span aria-hidden>–</span>
        <span className="sr-only">No change since the previous round</span>
      </span>
    );
  }
  const up = change > 0;
  const places = Math.abs(change);
  return (
    <span
      className={`flex w-7 items-center gap-0.5 text-xs font-semibold tabular-nums ${
        up ? "text-win" : "text-loss"
      }`}
    >
      <svg viewBox="0 0 8 8" className="h-2 w-2 fill-current" aria-hidden>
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

function FormMarks({ results }: { results: Result[] }) {
  if (results.length === 0) return <span className="text-ink-faint">–</span>;
  return (
    <span className="inline-flex gap-0.5 align-middle">
      {results.map((r, i) => (
        <span
          key={i}
          aria-hidden
          className={`flex size-[18px] items-center justify-center rounded-sm font-display text-xs leading-none font-bold ${
            r === "W" ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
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
