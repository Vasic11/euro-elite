"use client";

import { useMemo } from "react";

import { formatPersonName } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { statRow } from "@/lib/stats/boxScore";
import { type GamePlayerLine, teamBox } from "@/lib/stats/game";
import type { LiveBoxPlayer } from "@/lib/stats/liveState";

import { BoxScore } from "./BoxScore";
import { BoxScoreMobile } from "./BoxScoreMobile";
import { mobileBoxTeam } from "./boxData";
import { type PanelPlayer, PlayerPanelProvider } from "./PlayerPanel";

/** A player of either club as the page knows him (season data), for names and photos. */
export type LiveRosterPlayer = {
  personCode: string;
  name: string;
  imageUrl: string | null;
};

/**
 * The live box score of an unplayed game, drawn with the same tables as a
 * played one (`BoxScore` from `lg`, `BoxScoreMobile` below), plus a dot for
 * the players on the court. Names and photos come from the page's season data
 * by person code; a player it does not know (signed today) gets the API's
 * name, formatted. Once the sync stores the game, the page shows the database's
 * box score instead and this is never rendered.
 */
export function LiveBoxScore({
  home,
  away,
  players,
  roster,
}: {
  home: TeamSummary;
  away: TeamSummary;
  players: LiveBoxPlayer[];
  roster: LiveRosterPlayer[];
}) {
  const known = useMemo(() => new Map(roster.map((p) => [p.personCode, p])), [roster]);
  const headshots = useMemo(
    () => new Map(roster.map((p) => [p.personCode, p.imageUrl])),
    [roster],
  );
  const profiles = useMemo(() => new Set(roster.map((p) => p.personCode)), [roster]);

  const lines: GamePlayerLine[] = players.map((p) => ({
    personCode: p.personCode,
    name: known.get(p.personCode)?.name ?? formatPersonName(p.name),
    dorsal: p.dorsal,
    isHome: p.isHome,
    line: p.line,
  }));
  const onCourt = new Set(players.filter((p) => p.onCourt).map((p) => p.personCode));
  const boxes = [teamBox(lines, true, onCourt), teamBox(lines, false, onCourt)] as const;

  const panelPlayers: PanelPlayer[] = lines
    .filter((p) => p.line.seconds > 0 || onCourt.has(p.personCode))
    .map((p) => ({
      personCode: p.personCode,
      name: p.name,
      dorsal: p.dorsal,
      started: p.line.started,
      team: p.isHome ? home : away,
      imageUrl: headshots.get(p.personCode) ?? null,
      hasProfile: profiles.has(p.personCode),
      row: statRow([p.line], "totals", true)!,
    }));

  return (
    <PlayerPanelProvider players={panelPlayers}>
      <div className="hidden space-y-6 lg:block">
        {[home, away].map((team, i) => (
          <BoxScore
            key={team.code}
            team={team}
            box={boxes[i]}
            profiles={profiles}
            headshots={headshots}
            onCourt={onCourt}
          />
        ))}
      </div>
      <div className="lg:hidden">
        <BoxScoreMobile
          teams={[
            mobileBoxTeam(home, boxes[0], headshots, onCourt),
            mobileBoxTeam(away, boxes[1], headshots, onCourt),
          ]}
        />
      </div>
    </PlayerPanelProvider>
  );
}
