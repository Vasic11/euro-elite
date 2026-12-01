import type { GameDetail } from "@/lib/data/types";
import { type ComparisonRow, teamComparison } from "@/lib/stats/gameCenter";
import { teamBox } from "@/lib/stats/game";

import { ClubsHeader } from "./ClubsHeader";
import { Card } from "./overview/parts";

/**
 * Team stats tab: zbir box score-a oba tima, red po statistici. Dva bara rastu
 * iz sredine; bolja strana je narandžasta (boje klubova se ponekad poklapaju,
 * npr. dva crvena kluba), slabija siva.
 */
export function TeamStats({ game }: { game: GameDetail }) {
  const home = teamBox(game.players, true).total;
  const away = teamBox(game.players, false).total;

  return (
    <Card title="Team stats">
      {home && away ? (
        <>
          <ClubsHeader home={game.home.team} away={game.away.team} />
          <ul className="space-y-4">
            {teamComparison(home, away).map((row) => (
              <Row key={row.label} row={row} />
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-ink-muted">The box score is not available yet.</p>
      )}
    </Card>
  );
}

function Row({ row }: { row: ComparisonRow }) {
  const max = Math.max(row.home ?? 0, row.away ?? 0);
  const width = (v: number | null) => (max > 0 && v != null ? (v / max) * 100 : 0);
  const tone = (side: "home" | "away") =>
    row.better === side || row.better === null ? "bg-accent" : "bg-ink-faint/40";
  const text = (side: "home" | "away") =>
    row.better === side ? "font-bold text-ink" : "text-ink-muted";

  return (
    <li className="space-y-1.5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-3 text-sm tabular-nums">
        <span className={text("home")}>{row.homeText}</span>
        <span className="text-center text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {row.label}
        </span>
        <span className={`text-right ${text("away")}`}>{row.awayText}</span>
      </div>
      <div aria-hidden className="grid grid-cols-2 gap-1">
        <div className="flex h-2 justify-end overflow-hidden rounded-l-full bg-canvas">
          <span
            className={`h-full rounded-l-full ${tone("home")}`}
            style={{ width: `${width(row.home)}%` }}
          />
        </div>
        <div className="flex h-2 overflow-hidden rounded-r-full bg-canvas">
          <span
            className={`h-full rounded-r-full ${tone("away")}`}
            style={{ width: `${width(row.away)}%` }}
          />
        </div>
      </div>
    </li>
  );
}
