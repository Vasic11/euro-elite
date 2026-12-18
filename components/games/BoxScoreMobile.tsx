"use client";

import { useState } from "react";

import { StatTable } from "@/components/players/stats/StatTable";
import { Segmented } from "@/components/ui/Segmented";
import { splitName } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { StatRow } from "@/lib/stats/boxScore";
import { BOX_GROUPS, type BoxColumnKey } from "@/lib/stats/gameView";

import { BoxAvatar } from "./BoxAvatar";
import { BOX_VIEWS, BoxGroupTable, type BoxView, ScrollShadow } from "./BoxGroupTable";
import { ClubCrest } from "./ClubCrest";
import { OnCourtDot, OnCourtLegend } from "./OnCourtDot";
import { PlayerButton } from "./PlayerPanel";

export type MobileBoxPlayer = {
  personCode: string;
  name: string;
  dorsal: number | null;
  started: boolean;
  imageUrl: string | null;
  row: StatRow;
  /** On the court right now (live box score only). */
  onCourt?: boolean;
};

export type MobileBoxTeam = {
  team: TeamSummary;
  /** Starters first, then the bench, as `teamBox` orders them. */
  played: MobileBoxPlayer[];
  dnp: { personCode: string; name: string; dorsal: number | null }[];
  total: StatRow | null;
};

/**
 * The box score below `lg`. One team at a time, and either one group of
 * columns (Basic, Shooting, Boards, Other: no sideways scroll at all) or
 * "All": the desktop table with every column, scrolling sideways inside the
 * card with the player column stuck to the left. The page itself never
 * scrolls sideways. Names open the player's panel, as on desktop.
 */
export function BoxScoreMobile({ teams }: { teams: [MobileBoxTeam, MobileBoxTeam] }) {
  const [side, setSide] = useState<"home" | "away">("home");
  const [view, setView] = useState<BoxView>("basic");
  const box = teams[side === "home" ? 0 : 1];
  const viewLabel = BOX_VIEWS.find((v) => v.value === view)!.label;

  return (
    <section className="space-y-4 rounded-lg bg-paper p-4 ring-1 ring-line">
      <h2 className="sr-only">Box score</h2>
      <Segmented
        label="Team"
        fill
        value={side}
        options={[
          { value: "home", label: teams[0].team.shortName },
          { value: "away", label: teams[1].team.shortName },
        ]}
        onChange={setSide}
      />
      <Segmented
        label="Columns"
        fill
        value={view}
        options={BOX_VIEWS}
        onChange={setView}
      />

      {box.played.length === 0 || !box.total ? (
        <p className="text-sm text-ink-muted">The box score is not available yet.</p>
      ) : view === "all" ? (
        <AllColumns box={box} total={box.total} />
      ) : (
        <GroupTable
          box={box}
          total={box.total}
          columns={BOX_GROUPS.find((g) => g.id === view)!.columns}
          label={viewLabel}
        />
      )}

      <div className="space-y-2 text-xs text-ink-muted">
        {box.dnp.length > 0 && (
          <p>
            <span className="font-semibold text-ink">Did not play: </span>
            {box.dnp
              .map((p) => `${p.dorsal != null ? `#${p.dorsal} ` : ""}${p.name}`)
              .join(", ")}
          </p>
        )}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-1 rounded-full bg-accent" />
            Starting five
          </span>
          {teams.some((t) => t.played.some((p) => p.onCourt)) && <OnCourtLegend />}
        </p>
      </div>
    </section>
  );
}

/** Starter mark, number, photo and "N. Lastname", as one button for the panel. */
function PlayerCell({
  player: p,
  teamCode,
  photoFrom360 = false,
}: {
  player: MobileBoxPlayer;
  teamCode: string;
  /** Hide the photo on a 320px phone, where the group's numbers need the room. */
  photoFrom360?: boolean;
}) {
  const { first, last } = splitName(p.name);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden
        className={`h-4 w-1 shrink-0 rounded-full ${p.started ? "bg-accent" : ""}`}
      />
      <span className="w-4 shrink-0 text-right text-ink-faint tabular-nums">
        {p.dorsal ?? ""}
      </span>
      <PlayerButton
        code={p.personCode}
        className="group/name -my-1 flex min-w-0 items-center gap-1.5 rounded py-1 font-semibold"
      >
        <BoxAvatar
          imageUrl={p.imageUrl}
          name={p.name}
          teamCode={teamCode}
          className={photoFrom360 ? "max-[359px]:hidden" : ""}
        />
        <span className="min-w-0 truncate group-hover/name:text-accent-ink">
          {first ? `${first[0]}. ${last}` : last}
        </span>
        {p.started && <span className="sr-only"> (starter)</span>}
        {p.onCourt && <OnCourtDot />}
      </PlayerButton>
    </span>
  );
}

/** One group of columns for one team: nothing scrolls sideways. */
function GroupTable({
  box,
  total,
  columns,
  label,
}: {
  box: MobileBoxTeam;
  total: StatRow;
  columns: BoxColumnKey[];
  label: string;
}) {
  return (
    <BoxGroupTable
      caption={`${box.team.name} box score, ${label}`}
      head={
        <span className="flex items-center gap-1.5">
          <ClubCrest team={box.team} className="size-5" width={40} />
          <span className="truncate">{box.team.shortName}</span>
        </span>
      }
      columns={columns}
      sections={[
        {
          key: "players",
          rows: box.played.map((p) => ({
            key: p.personCode,
            lead: <PlayerCell player={p} teamCode={box.team.code} photoFrom360 />,
            row: p.row,
          })),
        },
      ]}
      footer={{
        lead: "Team",
        // Lined up with the names (the photo shows from 360px)
        leadClassName: "pl-9 min-[360px]:pl-[4.375rem]",
        row: total,
        // The sum of +/- is five times the margin: it means nothing.
        blank: ["pm"],
      }}
    />
  );
}

type AllItem = { kind: "player"; player: MobileBoxPlayer } | { kind: "team" };

/** The desktop table with every column, scrolling sideways inside the card. */
function AllColumns({ box, total }: { box: MobileBoxTeam; total: StatRow }) {
  const items: AllItem[] = [
    ...box.played.map((player): AllItem => ({ kind: "player", player })),
    { kind: "team" },
  ];
  return (
    <ScrollShadow label={`${box.team.name} box score, all columns`}>
      <StatTable
        caption={`${box.team.name} box score, all columns`}
        items={items}
        getKey={(i) => (i.kind === "player" ? i.player.personCode : "team")}
        getRow={(i) => (i.kind === "player" ? i.player.row : total)}
        variant="games"
        emphasize={(i) => i.kind === "team"}
        blank={(i, key) => i.kind === "team" && key === "pm"}
        lead={{
          header: "Player",
          cell: (i) =>
            i.kind === "team" ? (
              <span className="pl-[4.125rem]">Team</span>
            ) : (
              <span className="block w-40">
                <PlayerCell player={i.player} teamCode={box.team.code} />
              </span>
            ),
        }}
      />
    </ScrollShadow>
  );
}
