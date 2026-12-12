import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { playerHref } from "@/components/players/PlayerCard";
import { formatStat } from "@/lib/euroleague/format";
import type { Player } from "@/lib/euroleague/types";
import { LEADER_CATEGORIES, type LeaderCategory, leadersFor } from "@/lib/stats/leaders";

import { LeaderSwitch } from "./LeaderSwitch";

/** Home order, with the short chip labels. */
const HOME_CATEGORIES: { key: LeaderCategory["key"]; short: string }[] = [
  { key: "points", short: "PTS" },
  { key: "rebounds", short: "REB" },
  { key: "assists", short: "AST" },
  { key: "pir", short: "PIR" },
  { key: "steals", short: "STL" },
  { key: "blocks", short: "BLK" },
];

/**
 * Top 5 in six categories (`leadersFor`, from the players the page already
 * has). Every list is rendered here; `LeaderSwitch` shows one at a time,
 * picked with chips (`compact`: at every width; otherwise all six as a 3 × 2
 * grid from `lg`). The rank is the real order, so the rows are numbered.
 */
export function SeasonLeaders({
  players,
  compact = false,
}: {
  players: Player[];
  compact?: boolean;
}) {
  const categories = HOME_CATEGORIES.map(({ key, short }) => {
    const { label } = LEADER_CATEGORIES.find((c) => c.key === key)!;
    return {
      key,
      label,
      short,
      panel: <LeaderList players={leadersFor(players, key, 5)} statKey={key} />,
    };
  });
  return <LeaderSwitch categories={categories} compact={compact} />;
}

function LeaderList({
  players,
  statKey,
}: {
  players: Player[];
  statKey: LeaderCategory["key"];
}) {
  return (
    <ol className="divide-y divide-line">
      {players.map((p, i) => (
        <li key={p.code}>
          <Link
            href={playerHref(p.code)}
            className="group flex min-w-0 items-center gap-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span
              className={`w-4 shrink-0 font-display text-lg font-bold ${i === 0 ? "text-accent-ink" : "text-ink-faint"}`}
            >
              {i + 1}
            </span>
            {p.team.crestUrl ? (
              <ClubCrest team={p.team} className="size-[22px]" width={44} />
            ) : (
              <span className="size-[22px] shrink-0" />
            )}
            <span className="min-w-0 flex-1 truncate text-sm font-semibold group-hover:text-accent-ink">
              {p.name}
            </span>
            <span className="shrink-0 font-display text-xl font-bold tabular-nums">
              {formatStat(p.averages?.[statKey])}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
