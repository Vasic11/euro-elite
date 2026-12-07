import Image from "next/image";
import Link from "next/link";

import { formatStat } from "@/lib/euroleague/format";
import type { Player } from "@/lib/euroleague/types";
import { LEADER_CATEGORIES, type LeaderCategory, leadersFor } from "@/lib/stats/leaders";
import { playerHref } from "@/components/players/PlayerCard";

/** Top 3 u svakoj kategoriji. Rang je stvarni redosled, pa ima smisla da bude numerisan. */
export function SeasonLeaders({
  players,
  categories,
}: {
  players: Player[];
  /** Which categories to show, in this order; all of them by default. */
  categories?: LeaderCategory["key"][];
}) {
  const shown = categories
    ? categories.flatMap((key) => LEADER_CATEGORIES.filter((c) => c.key === key))
    : LEADER_CATEGORIES;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((category) => {
        const leaders = leadersFor(players, category.key);
        return (
          <section
            key={category.key}
            className="rounded-lg bg-paper p-5 ring-1 ring-line"
          >
            <h3 className="font-display text-xl font-bold">{category.label}</h3>
            <ol className="mt-3 divide-y divide-line">
              {leaders.map((p, i) => (
                <li key={p.code}>
                  <Link
                    href={playerHref(p.code)}
                    className="group flex items-center gap-3 py-2.5"
                  >
                    <span
                      className={`w-4 font-display text-lg font-bold ${i === 0 ? "text-accent-ink" : "text-ink-faint"}`}
                    >
                      {i + 1}
                    </span>
                    {p.team.crestUrl ? (
                      <Image
                        src={p.team.crestUrl}
                        alt=""
                        width={44}
                        height={44}
                        className="h-[22px] w-[22px] object-contain"
                      />
                    ) : (
                      <span className="h-[22px] w-[22px]" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold group-hover:text-accent-ink">
                      {p.name}
                    </span>
                    <span className="font-display text-xl font-bold">
                      {formatStat(p.averages?.[category.key])}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
