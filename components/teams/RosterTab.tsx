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
import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import { avatarSizes, PlayerAvatar } from "@/components/players/PlayerAvatar";
import { STRETCHED_LINK, StatTable } from "@/components/players/stats/StatTable";
import { Segmented } from "@/components/ui/Segmented";
import type { Player } from "@/lib/euroleague/types";
import type { StatMode, StatRow } from "@/lib/stats/boxScore";
import { formatStintDate } from "@/lib/stats/career";
import { BOX_GROUPS } from "@/lib/stats/gameView";
import type { RosterGroup, RosterRow, Transfer } from "@/lib/stats/teamView";

const MODES: { value: StatMode; label: string }[] = [
  { value: "averages", label: "Averages" },
  { value: "totals", label: "Totals" },
];

/** A player who left the club this season, with his numbers for it. */
export type DepartedRow = {
  transfer: Transfer;
  averages: StatRow | null;
  totals: StatRow | null;
  /** He has a profile page (still active in the league). */
  linked: boolean;
};

/**
 * The Roster tab: players by position with their numbers for this club only
 * (a player who arrived in a transfer counts only his games here), Averages
 * or Totals. From `xl` every box score column (as the box score, grouped
 * headers); below it the box score's phone pattern, one group of columns at
 * a time or All scrolling sideways. Every row opens the player. Below, the
 * players who left the club this season.
 */
export function RosterTab({
  groups,
  departed,
  seasonLabel,
}: {
  groups: RosterGroup[];
  departed: DepartedRow[];
  seasonLabel: string;
}) {
  const [mode, setMode] = useState<StatMode>("averages");
  const [view, setView] = useState<BoxView>("basic");
  const note = mode === "averages" ? "per game" : "totals";
  const count = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="roster-heading"
        className="space-y-5 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-6 lg:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="roster-heading"
              className="font-display text-2xl leading-none font-extrabold uppercase"
            >
              Roster
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {count} players · {seasonLabel} season, {note}, games for this club only
            </p>
          </div>
          <Segmented label="Show" value={mode} options={MODES} onChange={setMode} />
        </div>

        {count === 0 ? (
          <p className="text-sm text-ink-muted">No players listed yet.</p>
        ) : (
          <>
            <div className="hidden space-y-8 xl:block">
              {groups.map((g) => (
                <div key={g.title} className="space-y-2">
                  <GroupTitle group={g} />
                  <ScrollShadow label={`${g.title}, all columns`}>
                    <RosterStatTable group={g} mode={mode} note={note} />
                  </ScrollShadow>
                </div>
              ))}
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
                groups.map((g) => (
                  <div key={g.title} className="space-y-2">
                    <GroupTitle group={g} />
                    <ScrollShadow label={`${g.title}, all columns`}>
                      <RosterStatTable group={g} mode={mode} note={note} />
                    </ScrollShadow>
                  </div>
                ))
              ) : (
                <BoxGroupTable
                  caption={`Roster, ${note}, ${BOX_VIEWS.find((v) => v.value === view)!.label}`}
                  head="Player"
                  columns={BOX_GROUPS.find((g) => g.id === view)!.columns}
                  linkedRows
                  extra={{ header: "GP", colClassName: "w-7" }}
                  sections={groups.map((g) => ({
                    key: g.title,
                    title: `${g.title} · ${g.rows.length}`,
                    rows: g.rows.flatMap((r) => {
                      const row = mode === "averages" ? r.averages : r.totals;
                      return row
                        ? [
                            {
                              key: r.player.code,
                              lead: <PhoneLead player={r.player} />,
                              extra: <span className="text-ink-muted">{row.games}</span>,
                              row,
                            },
                          ]
                        : [];
                    }),
                  }))}
                />
              )}
              <NotPlayed groups={groups} />
            </div>
          </>
        )}
      </section>

      {departed.length > 0 && <LeftTheClub departed={departed} mode={mode} />}
    </div>
  );
}

function GroupTitle({ group }: { group: RosterGroup }) {
  return (
    <h3 className="flex items-baseline gap-2 border-b-2 border-accent pb-1 font-display text-lg font-bold uppercase">
      {group.title}
      <span className="text-base font-semibold text-ink-faint">{group.rows.length}</span>
    </h3>
  );
}

/** Every column; a player who has not played for the club gets a row of "—". */
function RosterStatTable({
  group,
  mode,
  note,
}: {
  group: RosterGroup;
  mode: StatMode;
  note: string;
}) {
  return (
    <StatTable
      caption={`${group.title}, ${note}`}
      items={group.rows}
      getKey={(r) => r.player.code}
      getRow={(r) => (mode === "averages" ? r.averages : r.totals) ?? EMPTY_ROW}
      blank={(r) => r.averages == null}
      variant="season"
      linkedRows
      lead={{ header: "Player", cell: (r) => <DesktopLead row={r} /> }}
      extra={[
        {
          header: "#",
          // The row's link: its overlay covers the row. The name in the first
          // cell is the same link for keyboards and screen readers.
          cell: (r) => (
            <Link
              href={`/players/${r.player.code}`}
              tabIndex={-1}
              aria-hidden
              className={`font-display font-bold text-ink-muted ${STRETCHED_LINK}`}
            >
              {r.player.jerseyNumber ?? "—"}
            </Link>
          ),
        },
      ]}
    />
  );
}

/** A row for a player without games: every number is blanked anyway. */
const EMPTY_ROW: StatRow = {
  mode: "totals",
  games: 0,
  starts: 0,
  values: {
    seconds: 0,
    points: 0,
    twoMade: 0,
    twoAttempted: 0,
    threeMade: 0,
    threeAttempted: 0,
    ftMade: 0,
    ftAttempted: 0,
    offRebounds: 0,
    defRebounds: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    turnovers: 0,
    blocks: 0,
    blocksAgainst: 0,
    foulsCommitted: 0,
    foulsDrawn: 0,
    plusMinus: 0,
    pir: 0,
  },
  twoPct: null,
  threePct: null,
  ftPct: null,
};

/** Missed / Out badge (one at a time, as on the player cards) and where he came from. */
function PlayerNotes({ player }: { player: Player }) {
  if (!player.missedLastGame && !player.outSince && !player.previousClub) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {player.missedLastGame && <MissedGameBadge compact />}
      {player.outSince && <OutBadge since={player.outSince} compact />}
      {player.previousClub && (
        <span
          title={`Joined from ${player.previousClub.name}`}
          className="inline-flex min-w-0 items-center gap-1 text-[11px] text-ink-muted"
        >
          from
          <ClubCrest
            team={player.previousClub}
            className="size-3.5 shrink-0"
            width={28}
          />
          <span className="truncate">{player.previousClub.shortName}</span>
        </span>
      )}
    </span>
  );
}

function DesktopLead({ row: { player } }: { row: RosterRow }) {
  return (
    <span className="flex w-44 items-center gap-2.5">
      <PlayerAvatar
        imageUrl={player.imageUrl}
        name={player.name}
        teamCode={player.team.code}
        sizeClass="size-9"
        sizes={avatarSizes(36)}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <Link
          href={`/players/${player.code}`}
          className="pointer-events-auto relative z-10 truncate rounded-sm font-semibold hover:text-accent-ink hover:underline"
        >
          {player.name}
        </Link>
        {player.country && (
          <span className="truncate text-[11px] text-ink-muted">{player.country}</span>
        )}
        <span className="pointer-events-auto relative z-10 min-w-0">
          <PlayerNotes player={player} />
        </span>
      </span>
    </span>
  );
}

function PhoneLead({ player }: { player: Player }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <Link
        href={`/players/${player.code}`}
        className={`flex min-w-0 items-center gap-2 ${STRETCHED_LINK}`}
      >
        <PlayerAvatar
          imageUrl={player.imageUrl}
          name={player.name}
          teamCode={player.team.code}
          sizeClass="size-7 max-[359px]:hidden"
          sizes={avatarSizes(28)}
        />
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 leading-tight font-semibold group-hover/row:text-accent-ink">
            {player.name}
          </span>
          <span className="truncate text-[11px] text-ink-muted">
            {[player.jerseyNumber && `#${player.jerseyNumber}`, player.country]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </Link>
      <PlayerNotes player={player} />
    </span>
  );
}

/** Phone: players without a game for the club, so the roster stays complete. */
function NotPlayed({ groups }: { groups: RosterGroup[] }) {
  const rows = groups.flatMap((g) => g.rows).filter((r) => r.averages == null);
  if (rows.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="font-display text-sm font-bold tracking-wide text-ink-muted uppercase">
        No games for the club yet
      </h3>
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.player.code} className="relative py-2 hover:bg-canvas">
            <PhoneLead player={r.player} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function LeftTheClub({ departed, mode }: { departed: DepartedRow[]; mode: StatMode }) {
  const fmt = (row: StatRow | null, n: (r: StatRow) => number) =>
    row == null
      ? "—"
      : mode === "averages"
        ? n(row).toFixed(1)
        : String(Math.round(n(row)));
  return (
    <section
      aria-labelledby="left-heading"
      className="space-y-4 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-6 lg:p-8"
    >
      <div>
        <h2
          id="left-heading"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Left the club
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          This season · numbers for this club,{" "}
          {mode === "averages" ? "per game" : "totals"}
        </p>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] sm:text-sm">
        <caption className="sr-only">Players who left the club this season</caption>
        <colgroup>
          <col />
          <col className="w-8 sm:w-12" />
          <col className="w-10 sm:w-14" />
          <col className="w-10 sm:w-14" />
        </colgroup>
        <thead className="font-display text-[13px] font-semibold text-ink-muted">
          <tr>
            <th scope="col" className="border-b border-line py-2 text-left">
              Player
            </th>
            <th scope="col" className="border-b border-line px-1 py-2 text-right">
              <abbr title="Games played" className="no-underline">
                GP
              </abbr>
            </th>
            <th scope="col" className="border-b border-line px-1 py-2 text-right">
              <abbr title="Points" className="no-underline">
                PTS
              </abbr>
            </th>
            <th
              scope="col"
              className="border-b border-line bg-accent-soft px-1 py-2 text-right text-ink"
            >
              <abbr title="Performance index rating" className="no-underline">
                PIR
              </abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {departed.map(({ transfer: t, averages, totals, linked }) => {
            const row = mode === "averages" ? averages : totals;
            return (
              <tr
                key={`${t.personCode}-${t.date}`}
                className={linked ? "group/row relative hover:bg-canvas" : undefined}
              >
                <th
                  scope="row"
                  className="border-b border-line py-2 pr-2 text-left font-normal"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    {linked ? (
                      <Link
                        href={`/players/${t.personCode}`}
                        className={`truncate font-semibold group-hover/row:text-accent-ink ${STRETCHED_LINK}`}
                      >
                        {t.name}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold">{t.name}</span>
                    )}
                    <span className="flex min-w-0 items-center gap-1 text-[11px] text-ink-muted">
                      <span className="shrink-0">
                        {t.date != null ? formatStintDate(t.date) : "Date unknown"} ·
                      </span>
                      {t.club ? (
                        <>
                          <span className="shrink-0">to</span>
                          <ClubCrest
                            team={t.club}
                            className="size-3.5 shrink-0"
                            width={28}
                          />
                          <span className="truncate">{t.club.shortName}</span>
                        </>
                      ) : (
                        <span className="truncate">left the EuroLeague</span>
                      )}
                    </span>
                  </span>
                </th>
                <td className="border-b border-line px-1 py-2 text-right text-ink-muted tabular-nums">
                  {row?.games ?? 0}
                </td>
                <td className="border-b border-line px-1 py-2 text-right tabular-nums">
                  {fmt(row, (r) => r.values.points)}
                </td>
                <td className="border-b border-line bg-accent-soft px-1 py-2 text-right font-display text-[15px] font-bold tabular-nums">
                  {fmt(row, (r) => r.values.pir)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
