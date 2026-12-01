import Link from "next/link";

import { PlayerImage } from "@/components/players/PlayerImage";
import type { GameDetail } from "@/lib/data/types";
import { clubColor } from "@/lib/euroleague/clubColors";
import { splitName } from "@/lib/euroleague/format";
import {
  type GameLeader,
  type GameLeaderRow,
  gameLeaderRows,
  MIN_ATTEMPTS,
} from "@/lib/stats/gameCenter";

import { Card, SidesHeader } from "./parts";

/**
 * Game leaders like euroleague.net: one row per stat, the home leader on the
 * left (photo, name, value), the stat in the middle, the away leader mirrored
 * on the right. The better value of the row is black, the other grey.
 * Photos come from the season's players (already cached), keyed by code.
 */
export function GameLeaders({
  game,
  headshots,
}: {
  game: GameDetail;
  /** Current players' photos by code; a code in the map also has a profile page. */
  headshots: Map<string, string | null>;
}) {
  const rows = gameLeaderRows(game.players);
  if (rows.every((r) => !r.home && !r.away)) return null;
  const from = `?from=${encodeURIComponent(`/games/${game.gameCode}`)}`;

  return (
    <Card title="Game leaders">
      {/* Narrower than the card on desktop, so names stay close to their values */}
      <div className="mx-auto max-w-3xl space-y-2">
        <SidesHeader home={game.home.team} away={game.away.team} />
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li
              key={row.key}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 sm:gap-4"
            >
              <Leader
                row={row}
                side="home"
                team={game.home.team.code}
                headshots={headshots}
                from={from}
              />
              <span className="w-11 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:w-14">
                {row.label}
              </span>
              <Leader
                row={row}
                side="away"
                team={game.away.team.code}
                headshots={headshots}
                from={from}
              />
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-ink-muted">
        Shooting leaders need at least {MIN_ATTEMPTS.two} two-point, {MIN_ATTEMPTS.three}{" "}
        three-point or {MIN_ATTEMPTS.ft} free throw attempts.
      </p>
    </Card>
  );
}

function Leader({
  row,
  side,
  team,
  headshots,
  from,
}: {
  row: GameLeaderRow;
  side: "home" | "away";
  team: string;
  headshots: Map<string, string | null>;
  from: string;
}) {
  const leader: GameLeader | null = row[side];
  const right = side === "away";
  if (!leader) {
    return (
      <span className={`text-ink-faint ${right ? "text-right" : ""}`} aria-label="None">
        —
      </span>
    );
  }

  const { player } = leader;
  const { last } = splitName(player.name);
  const hasProfile = headshots.has(player.personCode);
  const lead = row.better === side || row.better === null;
  const name = (
    <>
      <span className="sm:hidden">{last}</span>
      <span className="hidden sm:inline">{player.name}</span>
    </>
  );

  return (
    <div
      className={`flex min-w-0 items-center gap-2 sm:gap-3 ${right ? "flex-row-reverse text-right" : ""}`}
    >
      <span
        className="relative size-8 shrink-0 overflow-hidden rounded-full sm:size-12"
        style={{ backgroundColor: clubColor(team) }}
      >
        <PlayerImage
          src={headshots.get(player.personCode) ?? null}
          name={player.name}
          sizes="48px"
        />
      </span>

      {/* Phone: value over the last name; wider: name, then value next to the middle */}
      <div
        className={`flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3 ${
          right ? "items-end sm:flex-row-reverse" : "items-start"
        }`}
      >
        {hasProfile ? (
          <Link
            href={`/players/${player.personCode}${from}`}
            className="order-2 max-w-full min-w-0 truncate text-sm font-semibold hover:text-accent-ink hover:underline sm:order-none sm:flex-1 sm:text-base"
          >
            {name}
          </Link>
        ) : (
          <span className="order-2 max-w-full min-w-0 truncate text-sm font-semibold sm:order-none sm:flex-1 sm:text-base">
            {name}
          </span>
        )}
        <span
          className={`order-1 flex shrink-0 flex-col leading-none sm:order-none ${right ? "items-end sm:items-start" : "items-start sm:items-end"}`}
        >
          <span
            className={`font-display text-xl font-extrabold tabular-nums sm:text-2xl ${lead ? "text-ink" : "text-ink-faint"}`}
          >
            {leader.text}
          </span>
          {leader.detail && (
            <span className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {leader.detail}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}
