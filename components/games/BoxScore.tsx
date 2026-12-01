import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { StatTable } from "@/components/players/stats/StatTable";
import { clubColor } from "@/lib/euroleague/clubColors";
import { splitName } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import { statRow } from "@/lib/stats/boxScore";
import type { GamePlayerLine, TeamBox } from "@/lib/stats/game";

type Item = { kind: "player"; player: GamePlayerLine } | { kind: "team" };

/**
 * Box score jednog tima: svi igrači koji su igrali (starteri prvi, označeni
 * narandžastom crticom), red "Team" sa zbirom, a ispod ko nije ulazio u igru.
 * Igrač je link na profil samo ako profil postoji (igrač koji je otišao iz
 * lige ga nema).
 */
export function BoxScore({
  team,
  box,
  gameCode,
  profiles,
}: {
  team: TeamSummary;
  box: TeamBox;
  gameCode: number;
  /** Codes of players who have a profile page. */
  profiles: Set<string>;
}) {
  const from = `?from=${encodeURIComponent(`/games/${gameCode}`)}`;
  const playerName = (p: GamePlayerLine, children: ReactNode) =>
    profiles.has(p.personCode) ? (
      <Link
        href={`/players/${p.personCode}${from}`}
        className="font-semibold hover:text-accent-ink hover:underline"
      >
        {children}
      </Link>
    ) : (
      <span className="font-semibold">{children}</span>
    );

  const items: Item[] = [
    ...box.played.map((player): Item => ({ kind: "player", player })),
    ...(box.total ? [{ kind: "team" } as const] : []),
  ];

  return (
    <section className="space-y-5 rounded-lg bg-paper p-6 ring-1 ring-line sm:p-8">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="h-8 w-1.5 rounded-full"
          style={{ backgroundColor: clubColor(team.code) }}
        />
        {team.crestUrl && (
          <Image
            src={team.crestUrl}
            alt=""
            width={64}
            height={64}
            className="h-8 w-8 object-contain"
          />
        )}
        <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
          <Link
            href={`/teams/${team.code.toLowerCase()}`}
            className="hover:text-accent-ink"
          >
            {team.name}
          </Link>
        </h2>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">The box score is not available yet.</p>
      ) : (
        <div className="-mx-6 sm:mx-0">
          <StatTable
            caption={`${team.name} box score`}
            items={items}
            getKey={(i) => (i.kind === "player" ? i.player.personCode : "team")}
            getRow={(i) =>
              i.kind === "player" ? statRow([i.player.line], "totals")! : box.total!
            }
            variant="games"
            emphasize={(i) => i.kind === "team"}
            // The sum of +/- is five times the margin: it means nothing.
            blank={(i, key) => i.kind === "team" && key === "pm"}
            lead={{
              header: "Player",
              cell: (i) => {
                if (i.kind === "team") return <span className="pl-10">Team</span>;
                const p = i.player;
                const { first, last } = splitName(p.name);
                return (
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className={`h-4 w-1 shrink-0 rounded-full ${
                        p.line.started ? "bg-accent" : ""
                      }`}
                    />
                    <span className="w-5 shrink-0 text-right font-display text-base text-ink-faint tabular-nums">
                      {p.dorsal ?? ""}
                    </span>
                    {playerName(
                      p,
                      <>
                        {/* Initial and last name on a phone, so the stats get the room */}
                        <span className="sm:hidden">
                          {first ? `${first[0]}. ${last}` : last}
                        </span>
                        <span className="hidden sm:inline">{p.name}</span>
                      </>,
                    )}
                    {p.line.started && <span className="sr-only">(starter)</span>}
                  </span>
                );
              },
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-sm">
        {box.dnp.length > 0 ? (
          <p className="text-ink-muted">
            <span className="font-semibold text-ink">Did not play: </span>
            {box.dnp.map((p, i) => (
              <span key={p.personCode}>
                {i > 0 && ", "}
                {p.dorsal != null && `#${p.dorsal} `}
                {profiles.has(p.personCode) ? (
                  <Link
                    href={`/players/${p.personCode}${from}`}
                    className="hover:text-accent-ink hover:underline"
                  >
                    {p.name}
                  </Link>
                ) : (
                  p.name
                )}
              </span>
            ))}
          </p>
        ) : (
          <span />
        )}
        {items.length > 0 && (
          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <span aria-hidden className="h-3 w-1 rounded-full bg-accent" />
            Starting five
          </p>
        )}
      </div>
    </section>
  );
}
