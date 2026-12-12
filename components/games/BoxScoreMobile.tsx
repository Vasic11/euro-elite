"use client";

import { useState } from "react";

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

import { ClubCrest } from "./ClubCrest";
import { PlayerButton } from "./PlayerPanel";

export type MobileBoxPlayer = {
  personCode: string;
  name: string;
  dorsal: number | null;
  started: boolean;
  row: StatRow;
};

export type MobileBoxTeam = {
  team: TeamSummary;
  /** Starters first, then the bench, as `teamBox` orders them. */
  played: MobileBoxPlayer[];
  dnp: { personCode: string; name: string; dorsal: number | null }[];
  total: StatRow | null;
};

const SHOOTING = new Set<BoxColumnKey>(["2fg", "3fg", "ft"]);

/**
 * The box score below `lg`: one team at a time and one group of columns at a
 * time (Basic, Shooting, Boards, Other), so a phone never scrolls sideways.
 * The four groups together hold every column of the desktop table. Names open
 * the player's panel, as on desktop.
 */
export function BoxScoreMobile({ teams }: { teams: [MobileBoxTeam, MobileBoxTeam] }) {
  const [side, setSide] = useState<"home" | "away">("home");
  const [group, setGroup] = useState<BoxGroupId>("basic");
  const box = teams[side === "home" ? 0 : 1];
  const columns = BOX_GROUPS.find((g) => g.id === group)!.columns;
  const shooting = columns.some((c) => SHOOTING.has(c));
  // Fixed widths for the numbers; the name column takes the rest.
  const width = (key: BoxColumnKey) =>
    SHOOTING.has(key) ? "w-[3.75rem]" : key === "min" ? "w-12" : "w-9";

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
        value={group}
        options={BOX_GROUPS.map((g) => ({ value: g.id, label: g.label }))}
        onChange={setGroup}
      />

      {box.played.length === 0 || !box.total ? (
        <p className="text-sm text-ink-muted">The box score is not available yet.</p>
      ) : (
        <table className="-mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-0 text-[13px]">
          <caption className="sr-only">
            {box.team.name} box score, {BOX_GROUPS.find((g) => g.id === group)!.label}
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
            {box.played.map((p) => {
              const { first, last } = splitName(p.name);
              return (
                <tr key={p.personCode}>
                  <th
                    scope="row"
                    className="border-b border-line py-2 pr-1 pl-1 text-left font-normal"
                  >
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
                        className="-my-2 min-w-0 truncate rounded py-2 font-semibold hover:text-accent-ink"
                      >
                        {first ? `${first[0]}. ${last}` : last}
                        {p.started && <span className="sr-only"> (starter)</span>}
                      </PlayerButton>
                    </span>
                  </th>
                  {columns.map((c) => (
                    <Cell key={c} row={p.row} column={c} tall={shooting} />
                  ))}
                </tr>
              );
            })}
            <tr className="font-semibold">
              <th scope="row" className="py-2 pl-7 text-left">
                Team
              </th>
              {columns.map((c) =>
                // The sum of +/- is five times the margin: it means nothing.
                c === "pm" ? (
                  <td key={c} className="px-1 py-2 text-right text-ink-faint">
                    —
                  </td>
                ) : (
                  <Cell key={c} row={box.total!} column={c} tall={shooting} last />
                ),
              )}
            </tr>
          </tbody>
        </table>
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
