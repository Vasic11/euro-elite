import { PlayerAvatar } from "@/components/players/PlayerAvatar";
import type { GameDetail, GameSide } from "@/lib/data/types";
import type { GamePlayerLine } from "@/lib/stats/game";
import { bestOnTeam } from "@/lib/stats/gameView";

import { ClubCrest } from "../ClubCrest";
import { PlayerButton } from "../PlayerPanel";
import { Card } from "./parts";

/**
 * The two best players of each team by PIR: photo, name, points, rebounds
 * and assists, with the PIR on the right. A row opens the player's panel.
 */
export function BestOnTeam({
  game,
  headshots,
}: {
  game: GameDetail;
  /** Current players' photos by code. */
  headshots: Map<string, string | null>;
}) {
  const sides = [
    { side: game.home, best: bestOnTeam(game.players, true) },
    { side: game.away, best: bestOnTeam(game.players, false) },
  ].filter((s) => s.best.length > 0);
  if (sides.length === 0) return null;

  return (
    <Card title="Best on each team">
      <div className="space-y-5">
        {sides.map(({ side, best }) => (
          <TeamBest key={side.team.code} side={side} best={best} headshots={headshots} />
        ))}
      </div>
    </Card>
  );
}

function TeamBest({
  side,
  best,
  headshots,
}: {
  side: GameSide;
  best: GamePlayerLine[];
  headshots: Map<string, string | null>;
}) {
  return (
    <section className="space-y-1">
      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ink-muted uppercase">
        <ClubCrest team={side.team} className="size-5" width={40} />
        {side.team.shortName}
      </h3>
      <ul className="divide-y divide-line">
        {best.map((p) => (
          <li key={p.personCode}>
            <PlayerButton
              code={p.personCode}
              className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-canvas"
            >
              <PlayerAvatar
                imageUrl={headshots.get(p.personCode) ?? null}
                name={p.name}
                teamCode={side.team.code}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold group-hover:text-accent-ink">
                  {p.name}
                </span>
                <span className="block text-sm text-ink-muted tabular-nums">
                  {p.line.points} PTS · {p.line.rebounds} REB · {p.line.assists} AST
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end leading-none">
                <span className="font-display text-2xl font-extrabold text-accent-ink tabular-nums">
                  {p.line.pir}
                </span>
                <span className="mt-0.5 text-[11px] font-semibold text-ink-muted">
                  PIR
                </span>
              </span>
            </PlayerButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
