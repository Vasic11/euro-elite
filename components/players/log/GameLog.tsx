"use client";

import Link from "next/link";
import { useState } from "react";

import {
  BOX_VIEWS,
  BoxGroupTable,
  type BoxView,
  ScrollShadow,
} from "@/components/games/BoxGroupTable";
import { ClubCrest } from "@/components/games/ClubCrest";
import { STRETCHED_LINK } from "@/components/players/stats/StatTable";
import { Segmented } from "@/components/ui/Segmented";
import { type PlayerGameLine, statRow } from "@/lib/stats/boxScore";
import { BOX_GROUPS, type BoxColumnKey } from "@/lib/stats/gameView";
import {
  filterGameLog,
  GAME_LOG_FILTERS,
  type GameLogFilter,
  gameLogSummary,
  groupByMonth,
} from "@/lib/stats/playerView";

import { ClubName, GameLogTable, GameMeta, gameLabel, ResultBadge } from "./GameLogTable";
import { VenueIcon } from "./VenueIcon";

/**
 * The Game log tab: filters (All, Wins, Losses, Home, Away) over the games
 * already on the page, a summary, then every game. From `xl` one table with
 * every column; below it the box score's phone pattern (one group of
 * columns, or All scrolling sideways), games grouped by month. Newest first.
 * Every column needs ~1030 px: only from `xl` does the table fit the card
 * without scrolling sideways.
 */
export function GameLog({
  games,
  seasonLabel,
}: {
  /** Games he played (seconds > 0), newest first. */
  games: PlayerGameLine[];
  seasonLabel: string;
}) {
  const [filter, setFilter] = useState<GameLogFilter>("all");
  const [view, setView] = useState<BoxView>("basic");
  const shown = filterGameLog(games, filter);
  const summary = gameLogSummary(shown);
  const average = filter === "all" ? "Season average" : "Average";
  const filterLabel = GAME_LOG_FILTERS.find((f) => f.value === filter)!.label;

  return (
    <section
      aria-labelledby="log-heading"
      className="space-y-5 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-6 lg:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="log-heading"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Game log
        </h2>
        <Segmented
          label="Games"
          // Own full-width row on a phone, so five filters fit 320px.
          fill="mobile"
          value={filter}
          options={GAME_LOG_FILTERS}
          onChange={setFilter}
        />
      </div>

      {shown.length > 0 && (
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div className="border-t-2 border-line pt-2">
            <dt className="text-xs text-ink-muted">Team record</dt>
            <dd className="font-display text-2xl leading-tight font-bold tabular-nums">
              {summary.wins}–{summary.losses}
            </dd>
          </div>
          {(
            [
              ["Best PIR", summary.bestPir, (g: PlayerGameLine) => g.line.pir],
              ["Most points", summary.bestPoints, (g: PlayerGameLine) => g.line.points],
            ] as const
          ).map(([label, game, value]) =>
            game ? (
              <div key={label} className="border-t-2 border-line pt-2">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd>
                  <Link
                    href={`/games/${game.gameCode}`}
                    aria-label={`${label} ${value(game)}: ${gameLabel(game)}`}
                    className="group/best flex items-baseline gap-1.5"
                  >
                    <span className="font-display text-2xl leading-tight font-bold tabular-nums">
                      {value(game)}
                    </span>
                    <span className="flex min-w-0 gap-1 text-xs text-ink-muted group-hover/best:text-accent-ink group-hover/best:underline">
                      {game.isHome ? "vs" : "@"} <ClubName team={game.opponent} />
                    </span>
                  </Link>
                </dd>
              </div>
            ) : null,
          )}
        </dl>
      )}

      {shown.length === 0 ? (
        <p className="text-sm text-ink-muted">No games in this filter.</p>
      ) : (
        <>
          <div className="hidden xl:block">
            <GameLogTable
              caption={`Game log, ${seasonLabel} season, ${filterLabel}`}
              games={shown}
              average={average}
            />
          </div>

          <div className="space-y-4 xl:hidden">
            <Segmented
              label="Columns"
              fill
              value={view}
              options={BOX_VIEWS}
              onChange={setView}
            />
            {view === "all" ? (
              <ScrollShadow label="Game log, all columns">
                <GameLogTable
                  caption={`Game log, ${seasonLabel} season, ${filterLabel}, all columns`}
                  games={shown}
                  average="Average"
                />
              </ScrollShadow>
            ) : (
              <GameLogGroups
                games={shown}
                view={view}
                caption={`Game log, ${filterLabel}, ${BOX_VIEWS.find((v) => v.value === view)!.label}`}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * One group of columns in the box score's fixed table (no sideways scroll):
 * games by month or as one list, with an optional "Average" row. The phone
 * game log, and the Overview's last games at every width.
 */
export function GameLogGroups({
  games,
  view,
  caption,
  byMonth = true,
  average = true,
  headers,
}: {
  games: PlayerGameLine[];
  view: Exclude<BoxView, "all">;
  caption: string;
  byMonth?: boolean;
  average?: boolean;
  /** Own column headers, e.g. "REB" for total rebounds. */
  headers?: Partial<Record<BoxColumnKey, string>>;
}) {
  const rows = (list: PlayerGameLine[]) =>
    list.map((g) => ({
      key: String(g.gameCode),
      lead: <GameCell game={g} />,
      extra: <ResultBadge game={g} />,
      row: statRow([g.line], "totals")!,
    }));
  const avg = average
    ? statRow(
        games.map((g) => g.line),
        "averages",
      )
    : null;

  return (
    <BoxGroupTable
      caption={caption}
      head="Game"
      headers={headers}
      columns={BOX_GROUPS.find((g) => g.id === view)!.columns}
      linkedRows
      // From lg the result has its own column; below it, it is in the game cell.
      extra={{ header: "Result", className: "max-lg:hidden", colClassName: "lg:w-24" }}
      sections={
        byMonth
          ? groupByMonth(games).map((m) => ({
              key: m.key,
              title: m.label,
              rows: rows(m.games),
            }))
          : [{ key: "games", rows: rows(games) }]
      }
      footer={avg ? { lead: "Average", row: avg } : undefined}
    />
  );
}

/**
 * Home/away icon, crest and club name, then date and round, and below `lg`
 * W/L with the score (from `lg` they have their own Result column): one link
 * to the game, its overlay covering the row.
 */
function GameCell({ game: g }: { game: PlayerGameLine }) {
  return (
    <Link
      href={`/games/${g.gameCode}`}
      aria-label={gameLabel(g)}
      className={`flex min-w-0 flex-col gap-0.5 ${STRETCHED_LINK}`}
    >
      <span className="flex min-w-0 items-center gap-1.5 font-semibold group-hover/row:text-accent-ink">
        <VenueIcon home={g.isHome} className="w-4" />
        <ClubCrest team={g.opponent} className="size-5 shrink-0" width={40} />
        <ClubName team={g.opponent} />
      </span>
      {/* Under the name; flush left on a 320 px phone, so the score fits. */}
      <span className="pl-[1.375rem] max-[359px]:pl-0">
        <GameMeta game={g} result="below-lg" />
      </span>
    </Link>
  );
}
