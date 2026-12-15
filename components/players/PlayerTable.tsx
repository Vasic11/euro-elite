"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { BoxAvatar } from "@/components/games/BoxAvatar";
import { ScrollShadow } from "@/components/games/BoxGroupTable";
import { ClubCrest } from "@/components/games/ClubCrest";
import { DataTable } from "@/components/stats/DataTable";
import { useQueryParams } from "@/components/stats/useQueryParams";
import { Dropdown } from "@/components/ui/Dropdown";
import { Segmented } from "@/components/ui/Segmented";
import { normalizeForSearch, splitName } from "@/lib/euroleague/format";
import type { Position, TeamSummary } from "@/lib/euroleague/types";
import type { StatRow } from "@/lib/stats/boxScore";
import {
  MIN_GAMES_OPTIONS,
  type MinGames,
  minGamesThreshold,
  PLAYER_TABLE_MODES,
  type PlayerTableMode,
  seasonStatRow,
  unpackSeason,
} from "@/lib/stats/playersTableView";
import { nextSort, type SortDir, sortRows } from "@/lib/stats/sortRows";
import {
  PHONE_VIEWS,
  type PhoneView,
  pickColumns,
  PLAYER_PHONE_GROUPS,
  playerShotColumns,
  playerStatColumns,
  sortKeyOf,
} from "@/lib/stats/tableColumns";

import { playerHref } from "./links";

/** What the page sends for each player: no stat keys, the season as numbers. */
export type PlayerTableEntry = {
  code: string;
  name: string;
  imageUrl: string | null;
  teamCode: string;
  position: Position | null;
  country: string | null;
  transferred: boolean;
  out: boolean;
  /** `packSeason`, or null before his first minute. */
  season: number[] | null;
};

type Item = PlayerTableEntry & { team: TeamSummary; row: StatRow | null };

/** Rows shown at once; "Show 50 more" adds as many. */
const PAGE_SIZE = 50;

const POSITION_OPTIONS: { value: Position | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Guard", label: "Guards" },
  { value: "Forward", label: "Forwards" },
  { value: "Center", label: "Centers" },
];

type Show = "all" | "transferred" | "out";

const SHOW_OPTIONS: { value: Show; label: string }[] = [
  { value: "all", label: "All" },
  { value: "transferred", label: "Transferred" },
  { value: "out", label: "Out" },
];

const COLUMNS = playerStatColumns<Item>((i) => i.row);
const SHOT_COLUMNS = playerShotColumns<Item>((i) => i.row);
const ALL_COLUMNS = [...COLUMNS, ...SHOT_COLUMNS];
const SORT_KEYS = new Set(COLUMNS.map((c) => sortKeyOf(c)));
const MODES = new Set(PLAYER_TABLE_MODES.map((m) => m.value));

/**
 * Every player of the season in one table: search and filters, Per game /
 * Totals / Per 36, sorting by any column (PIR by default). Sort and mode live
 * in the URL (`?sort=pts&dir=asc&mode=totals`), so the Leaders page links
 * here sorted. Everything runs in the browser over what the page sent.
 */
export function PlayerTable({
  players,
  clubs,
}: {
  players: PlayerTableEntry[];
  clubs: TeamSummary[];
}) {
  const [params, setQuery] = useQueryParams();
  const sortParam = params.get("sort");
  const sort = {
    key: sortParam && SORT_KEYS.has(sortParam) ? sortParam : "pir",
    dir: (params.get("dir") === "asc" ? "asc" : "desc") as SortDir,
  };
  const modeParam = params.get("mode") as PlayerTableMode | null;
  const mode: PlayerTableMode =
    modeParam && MODES.has(modeParam) ? modeParam : "averages";

  const [query, setQueryText] = useState("");
  const [position, setPosition] = useState<Position | "all">("all");
  const [club, setClub] = useState("all");
  const [nation, setNation] = useState("all");
  const [minGames, setMinGames] = useState<MinGames>("any");
  const [show, setShow] = useState<Show>("all");
  const [view, setView] = useState<PhoneView>("basic");
  // Typing stays smooth: the input updates at once, the filtering when React gets to it.
  const deferredQuery = useDeferredValue(query);

  const teams = useMemo(() => new Map(clubs.map((c) => [c.code, c])), [clubs]);
  const seasons = useMemo(
    () => new Map(players.map((p) => [p.code, p.season ? unpackSeason(p.season) : null])),
    [players],
  );
  const maxGames = useMemo(
    () => Math.max(0, ...[...seasons.values()].map((s) => s?.games ?? 0)),
    [seasons],
  );

  const items = useMemo(
    () =>
      players.flatMap((p): Item[] => {
        const team = teams.get(p.teamCode);
        if (!team) return [];
        const season = seasons.get(p.code);
        return [{ ...p, team, row: season ? seasonStatRow(season, mode) : null }];
      }),
    [players, teams, seasons, mode],
  );

  const nationOptions = useMemo(() => {
    const countries = new Set(players.flatMap((p) => (p.country ? [p.country] : [])));
    return [
      { value: "all", label: "All" },
      ...[...countries].sort().map((c) => ({ value: c, label: c })),
    ];
  }, [players]);
  const clubOptions = useMemo(
    () => [
      { value: "all", label: "All" },
      ...clubs
        .toSorted((a, b) => a.shortName.localeCompare(b.shortName))
        .map((c) => ({ value: c.code, label: c.shortName })),
    ],
    [clubs],
  );

  const visible = useMemo(() => {
    const q = normalizeForSearch(deferredQuery.trim());
    const atLeast = minGamesThreshold(minGames, maxGames);
    const sortColumn = ALL_COLUMNS.find((c) => sortKeyOf(c) === sort.key)!;
    const filtered = items.filter(
      (p) =>
        (position === "all" || p.position === position) &&
        (club === "all" || p.teamCode === club) &&
        (nation === "all" || p.country === nation) &&
        (p.row?.games ?? 0) >= atLeast &&
        (show === "all" || (show === "transferred" ? p.transferred : p.out)) &&
        (q === "" ||
          normalizeForSearch(p.name).includes(q) ||
          normalizeForSearch(p.team.shortName).includes(q) ||
          normalizeForSearch(p.team.name).includes(q)),
    );
    return sortRows(filtered, sortColumn.value, sort.dir, (a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [
    items,
    deferredQuery,
    position,
    club,
    nation,
    minGames,
    maxGames,
    show,
    sort.key,
    sort.dir,
  ]);

  // The number of rows goes back to PAGE_SIZE when a filter or the sort
  // changes; remembering which filters the limit is for avoids an effect.
  const filterKey = `${deferredQuery}|${position}|${club}|${nation}|${minGames}|${show}|${sort.key}|${sort.dir}|${mode}`;
  const [paging, setPaging] = useState({ key: filterKey, limit: PAGE_SIZE });
  const limit = paging.key === filterKey ? paging.limit : PAGE_SIZE;
  const shown = visible.slice(0, limit);

  function onSort(key: string, lowerIsBetter?: boolean) {
    const next = nextSort(sort, key, lowerIsBetter);
    setQuery({
      sort: next.key === "pir" && next.dir === "desc" ? null : next.key,
      dir: next.dir === "desc" ? null : "asc",
    });
  }

  const caption = `Players, ${PLAYER_TABLE_MODES.find((m) => m.value === mode)!.label.toLowerCase()}, sorted by ${
    ALL_COLUMNS.find((c) => sortKeyOf(c) === sort.key)!.title
  }`;
  const table = (layout: "scroll" | "fit", columns: typeof COLUMNS) => (
    <DataTable
      caption={caption}
      items={shown}
      getKey={(p) => p.code}
      columns={columns}
      layout={layout}
      sort={sort}
      onSort={onSort}
      rowHref={(p) => playerHref(p.code)}
      lead={{
        header: "Player",
        cell: (p, i) => <PlayerLead player={p} rank={i + 1} compact={layout === "fit"} />,
      }}
    />
  );

  return (
    <div className="space-y-4">
      {/* Search, then the filters; they wrap on a phone (a dropdown inside a sideways scroller gets clipped) */}
      <div className="space-y-2 rounded-3xl bg-paper p-2 ring-1 ring-line">
        <label className="flex h-10 items-center gap-2.5 rounded-full bg-canvas px-4 transition-shadow focus-within:ring-2 focus-within:ring-accent">
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4 shrink-0 text-ink-faint"
            aria-hidden
          >
            <circle
              cx="7"
              cy="7"
              r="5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          <input
            type="search"
            placeholder="Search by player or club"
            aria-label="Search players"
            value={query}
            onChange={(e) => setQueryText(e.target.value)}
            className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-ink-faint sm:text-sm"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Position"
            value={position}
            options={POSITION_OPTIONS}
            onChange={setPosition}
          />
          <Dropdown label="Club" value={club} options={clubOptions} onChange={setClub} />
          <Dropdown
            label="Nation"
            value={nation}
            options={nationOptions}
            onChange={setNation}
          />
          <Dropdown
            label="Min. games"
            value={minGames}
            options={MIN_GAMES_OPTIONS}
            onChange={setMinGames}
          />
          <Segmented
            label="Show"
            value={show}
            options={SHOW_OPTIONS}
            onChange={setShow}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Numbers"
          value={mode}
          options={PLAYER_TABLE_MODES}
          onChange={(m) => setQuery({ mode: m === "averages" ? null : m })}
        />
        <p className="text-sm text-ink-muted" aria-live="polite">
          {visible.length} {visible.length === 1 ? "player" : "players"}
        </p>
      </div>

      {visible.length > 0 ? (
        <>
          {/* Desktop: every column, scrolling inside the card if the screen is narrower */}
          <div className="hidden overflow-hidden rounded-lg bg-paper ring-1 ring-line lg:block">
            {table("scroll", COLUMNS)}
          </div>
          {/* Phone: one group of columns, or All scrolling sideways */}
          <section className="space-y-4 rounded-lg bg-paper p-4 ring-1 ring-line lg:hidden">
            <Segmented
              label="Columns"
              fill
              value={view}
              options={PHONE_VIEWS}
              onChange={setView}
            />
            {view === "all" ? (
              <ScrollShadow label="Players table, all columns">
                {table("scroll", COLUMNS)}
              </ScrollShadow>
            ) : (
              table("fit", pickColumns(ALL_COLUMNS, PLAYER_PHONE_GROUPS[view]))
            )}
          </section>
          {visible.length > shown.length && (
            <button
              type="button"
              onClick={() => setPaging({ key: filterKey, limit: limit + PAGE_SIZE })}
              className="mx-auto flex h-12 items-center gap-2 rounded-full bg-paper px-6 font-display text-lg font-bold ring-1 ring-line transition-colors hover:bg-ink hover:text-paper hover:ring-ink"
            >
              Show {Math.min(PAGE_SIZE, visible.length - shown.length)} more
              <span className="font-semibold text-ink-faint">
                {shown.length} of {visible.length}
              </span>
            </button>
          )}
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-line bg-paper py-16 text-center">
          <p className="font-display text-xl font-bold">No players match these filters</p>
          <p className="mt-1 text-sm text-ink-muted">
            Try a different name or clear a filter.
          </p>
        </div>
      )}
    </div>
  );
}

/** Rank, photo, name (the row's link) and club under it. */
function PlayerLead({
  player: p,
  rank,
  compact,
}: {
  player: Item;
  rank: number;
  compact: boolean;
}) {
  const { first, last } = splitName(p.name);
  return (
    <span className={`flex min-w-0 items-center ${compact ? "gap-1.5" : "w-52 gap-2"}`}>
      <span className="w-5 shrink-0 text-right font-display text-sm font-semibold text-ink-faint tabular-nums">
        {rank}
      </span>
      <BoxAvatar
        imageUrl={p.imageUrl}
        name={p.name}
        teamCode={p.teamCode}
        className={compact ? "max-[359px]:hidden" : ""}
      />
      <span className="min-w-0">
        <Link
          href={playerHref(p.code)}
          className="block truncate font-semibold outline-none hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent"
        >
          {compact && first ? `${first[0]}. ${last}` : p.name}
        </Link>
        <span className="flex min-w-0 items-center gap-1 text-xs text-ink-muted">
          <ClubCrest team={p.team} className="size-3.5" width={40} />
          <span className="truncate">{p.team.shortName}</span>
        </span>
      </span>
    </span>
  );
}
