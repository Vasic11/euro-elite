import Link from "next/link";

import { BoxAvatar } from "@/components/games/BoxAvatar";
import { ClubCrest } from "@/components/games/ClubCrest";
import { OnCourtDot, OnCourtLegend } from "@/components/games/OnCourtDot";
import { PlayerButton } from "@/components/games/PlayerPanel";
import { StatTable } from "@/components/players/stats/StatTable";
import { clubColor } from "@/lib/euroleague/clubColors";
import type { TeamSummary } from "@/lib/euroleague/types";
import { statRow } from "@/lib/stats/boxScore";
import type { GamePlayerLine, TeamBox } from "@/lib/stats/game";

type Item = { kind: "player"; player: GamePlayerLine } | { kind: "team" };

/**
 * Box score jednog tima: svi igrači koji su igrali (starteri prvi, označeni
 * narandžastom crticom), red "Team" sa zbirom, a ispod ko nije ulazio u igru.
 * Ime igrača otvara njegov panel (`PlayerButton`); u "Did not play" ime je link
 * na profil samo ako profil postoji. Prikazuje se od `lg`; ispod je
 * `BoxScoreMobile`.
 */
export function BoxScore({
  team,
  box,
  profiles,
  headshots,
  onCourt,
}: {
  team: TeamSummary;
  box: TeamBox;
  /** Codes of players who have a profile page. */
  profiles: Set<string>;
  /** Current players' photos by code. */
  headshots: Map<string, string | null>;
  /** Live box score: codes of the players on the court right now. */
  onCourt?: Set<string>;
}) {
  // Photo and name are one button: it opens the player's panel (his whole
  // line and a profile link).
  const playerName = (p: GamePlayerLine) => (
    <PlayerButton
      code={p.personCode}
      className="group/name flex items-center gap-2 rounded font-semibold"
    >
      <BoxAvatar
        imageUrl={headshots.get(p.personCode) ?? null}
        name={p.name}
        teamCode={team.code}
      />
      <span className="group-hover/name:text-accent-ink group-hover/name:underline">
        {p.name}
      </span>
      {onCourt?.has(p.personCode) && <OnCourtDot />}
    </PlayerButton>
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
        <ClubCrest team={team} width={64} className="h-8 w-8" />
        <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
          <Link
            href={`/teams/${team.code.toLowerCase()}`}
            className="hover:text-accent-ink"
          >
            {team.shortName}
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
              i.kind === "player" ? statRow([i.player.line], "totals", true)! : box.total!
            }
            variant="games"
            emphasize={(i) => i.kind === "team"}
            // The sum of +/- is five times the margin: it means nothing.
            blank={(i, key) => i.kind === "team" && key === "pm"}
            lead={{
              header: "Player",
              cell: (i) => {
                // Lined up with the names: bar, number and photo come first.
                if (i.kind === "team") return <span className="pl-[4.75rem]">Team</span>;
                const p = i.player;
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
                    {playerName(p)}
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
                    href={`/players/${p.personCode}`}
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
          <p className="flex items-center gap-4 text-xs text-ink-muted">
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-1 rounded-full bg-accent" />
              Starting five
            </span>
            {onCourt && onCourt.size > 0 && <OnCourtLegend />}
          </p>
        )}
      </div>
    </section>
  );
}
