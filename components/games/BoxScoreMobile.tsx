"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { StatTable } from "@/components/players/stats/StatTable";
import { Segmented } from "@/components/ui/Segmented";
import { splitName } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { StatRow } from "@/lib/stats/boxScore";
import {
  BOX_COLUMNS,
  BOX_GROUPS,
  type BoxColumnKey,
  type BoxGroupId,
  boxCell,
} from "@/lib/stats/gameView";

import { BoxAvatar } from "./BoxAvatar";
import { ClubCrest } from "./ClubCrest";
import { PlayerButton } from "./PlayerPanel";

export type MobileBoxPlayer = {
  personCode: string;
  name: string;
  dorsal: number | null;
  started: boolean;
  imageUrl: string | null;
  row: StatRow;
};

export type MobileBoxTeam = {
  team: TeamSummary;
  /** Starters first, then the bench, as `teamBox` orders them. */
  played: MobileBoxPlayer[];
  dnp: { personCode: string; name: string; dorsal: number | null }[];
  total: StatRow | null;
};

type View = BoxGroupId | "all";

const VIEWS: { value: View; label: string }[] = [
  ...BOX_GROUPS.map((g) => ({ value: g.id, label: g.label })),
  { value: "all", label: "All" },
];

const SHOOTING = new Set<BoxColumnKey>(["2fg", "3fg", "ft"]);

/**
 * The box score below `lg`. One team at a time, and either one group of
 * columns (Basic, Shooting, Boards, Other: no sideways scroll at all) or
 * "All": the desktop table with every column, scrolling sideways inside the
 * card with the player column stuck to the left. The page itself never
 * scrolls sideways. Names open the player's panel, as on desktop.
 */
export function BoxScoreMobile({ teams }: { teams: [MobileBoxTeam, MobileBoxTeam] }) {
  const [side, setSide] = useState<"home" | "away">("home");
  const [view, setView] = useState<View>("basic");
  const box = teams[side === "home" ? 0 : 1];
  const viewLabel = VIEWS.find((v) => v.value === view)!.label;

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
      <Segmented label="Columns" fill value={view} options={VIEWS} onChange={setView} />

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
        <p className="flex items-center gap-2">
          <span aria-hidden className="h-3 w-1 rounded-full bg-accent" />
          Starting five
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
      </PlayerButton>
    </span>
  );
}

/** One group of columns in a fixed-width table: nothing scrolls sideways. */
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
  const shooting = columns.some((c) => SHOOTING.has(c));
  // Fixed widths for the numbers; the name column takes the rest.
  const width = (key: BoxColumnKey) =>
    SHOOTING.has(key) ? "w-[3.75rem]" : key === "min" ? "w-12" : "w-9";

  return (
    <table className="-mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-0 text-[13px]">
      <caption className="sr-only">
        {box.team.name} box score, {label}
      </caption>
      <colgroup>
        <col />
        {columns.map((c) => (
          <col key={c} className={width(c)} />
        ))}
      </colgroup>
      <thead className="font-display text-[13px] font-semibold text-ink-muted">
        <tr>
          <th scope="col" className="border-b border-line py-2 pl-1 text-left">
            <span className="flex items-center gap-1.5">
              <ClubCrest team={box.team} className="size-5" width={40} />
              <span className="truncate">{box.team.shortName}</span>
            </span>
          </th>
          {columns.map((c) => (
            <th
              key={c}
              scope="col"
              className={`border-b border-line px-1 py-2 text-right ${
                c === "pir" ? "bg-accent-soft text-ink" : ""
              }`}
            >
              <abbr title={BOX_COLUMNS[c].title} className="no-underline">
                {BOX_COLUMNS[c].header}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {box.played.map((p) => (
          <tr key={p.personCode}>
            <th
              scope="row"
              className="border-b border-line py-2 pr-1 pl-1 text-left font-normal"
            >
              <PlayerCell player={p} teamCode={box.team.code} photoFrom360 />
            </th>
            {columns.map((c) => (
              <Cell key={c} row={p.row} column={c} tall={shooting} />
            ))}
          </tr>
        ))}
        <tr className="font-semibold">
          {/* Lined up with the names (the photo shows from 360px) */}
          <th scope="row" className="py-2 pl-9 text-left min-[360px]:pl-[4.375rem]">
            Team
          </th>
          {columns.map((c) =>
            // The sum of +/- is five times the margin: it means nothing.
            c === "pm" ? (
              <td key={c} className="px-1 py-2 text-right text-ink-faint">
                —
              </td>
            ) : (
              <Cell key={c} row={total} column={c} tall={shooting} last />
            ),
          )}
        </tr>
      </tbody>
    </table>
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

/**
 * Wraps a table that scrolls sideways (`StatTable`'s own scroller): hides
 * the scrollbar (a finger, a trackpad or the keyboard still scroll it, the
 * scroller is focusable), and fades the right edge while there are more
 * columns to see.
 */
function ScrollShadow({ label, children }: { label: string; children: ReactNode }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const scroller = wrapper.current?.querySelector<HTMLElement>(".overflow-x-auto");
    if (!scroller) return;
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", label);
    const update = () =>
      setMore(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
    scroller.addEventListener("scroll", update, { passive: true });
    // Fires once right away, then on every size change: no setState in the effect body.
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [label]);

  return (
    <div
      ref={wrapper}
      className="relative -mx-4 [&_.overflow-x-auto]:[scrollbar-width:none] [&_.overflow-x-auto::-webkit-scrollbar]:hidden"
    >
      {children}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-paper to-transparent transition-opacity duration-200 motion-reduce:transition-none ${
          more ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function Cell({
  row,
  column,
  tall,
  last = false,
}: {
  row: StatRow;
  column: BoxColumnKey;
  /** Shooting group: rows hold two lines. */
  tall: boolean;
  last?: boolean;
}) {
  const { text, pct } = boxCell(row, column);
  return (
    <td
      className={`px-1 text-right whitespace-nowrap tabular-nums ${tall ? "py-1.5" : "py-2"} ${
        last ? "" : "border-b border-line"
      } ${
        column === "pir"
          ? "bg-accent-soft font-display text-[15px] font-bold"
          : column === "min"
            ? "text-ink-muted"
            : ""
      }`}
    >
      <span className="block">{text}</span>
      {pct && (
        <span className="block text-[11px] leading-tight text-ink-muted">{pct}</span>
      )}
    </td>
  );
}
