import Image from "next/image";

import { ClubCrest } from "@/components/games/ClubCrest";
import { NextGame } from "@/components/players/profile/Overview";
import { FormMarks } from "@/components/standings/StandingsTable";
import { clubColor } from "@/lib/euroleague/clubColors";
import { formatStat, ordinal, splitName } from "@/lib/euroleague/format";
import { averageTeamPir } from "@/lib/euroleague/teamStats";
import type { Team } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import type { Result } from "@/lib/stats/standings";

/**
 * Club header: crest on the club color, name (the same field as the
 * standings), place in the table, record, head coach, players, average PIR
 * and the last five results. From `lg` the next game sits on the right; on a
 * phone it is the Overview's first card instead.
 */
export function TeamHeader({
  team,
  rank,
  form,
  nextGame,
}: {
  team: Team;
  /** Place in the regular season table; null before it exists. */
  rank: number | null;
  /** Last results, oldest first. */
  form: Result[];
  nextGame?: ScheduledGame;
}) {
  const color = clubColor(team.code);
  const avgPir = averageTeamPir(team);

  return (
    <section
      className={`grid overflow-hidden rounded-lg bg-paper ring-1 ring-line lg:grid-cols-[200px_1fr] ${
        nextGame ? "lg:grid-cols-[200px_1fr_20rem]" : ""
      }`}
    >
      {/* Crest on the club color: a full-width band on top below lg, a band on
          the left with a slanted edge (as on the player cards) from lg. */}
      <div className="relative flex h-[140px] items-center justify-center lg:h-auto lg:min-h-[220px]">
        <div
          aria-hidden
          className="absolute inset-0 lg:[clip-path:polygon(0_0,100%_0,82%_100%,0_100%)]"
          style={{ backgroundColor: color }}
        />
        <span className="relative drop-shadow-[0_8px_16px_rgb(0_0_0/0.3)] lg:-ml-5">
          <ClubCrest
            team={team}
            className="size-24 lg:size-[120px]"
            width={256}
            sizes="(min-width: 1024px) 120px, 96px"
            priority
          />
        </span>
      </div>

      <div className="min-w-0 space-y-4 p-5 sm:space-y-5 sm:p-7">
        {/* The short name, as in the standings: no sponsor in the heading. */}
        <h1
          title={team.name}
          className="font-display text-4xl leading-[0.9] font-extrabold uppercase sm:text-6xl"
        >
          {team.shortName}
        </h1>

        <dl className="flex flex-wrap gap-x-5 gap-y-3 sm:gap-x-7 sm:gap-y-4">
          {rank != null && (
            <TeamStat
              label="Standings"
              value={`#${rank}`}
              title={`${ordinal(rank)} in the regular season table`}
              accent
            />
          )}
          <TeamStat label="Record" value={`${team.wins}–${team.losses}`} />
          <TeamStat label="Players" value={String(team.players.length)} />
          <TeamStat label="Average PIR" value={formatStat(avgPir)} />
          {form.length > 0 && (
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-xs text-ink-muted">Last {form.length}</dt>
              <dd className="flex h-6 items-center sm:h-[1.875rem]">
                <FormMarks results={form} />
              </dd>
            </div>
          )}
        </dl>

        {team.coach && (
          <CoachBlock name={team.coach.name} imageUrl={team.coach.imageUrl} />
        )}
      </div>

      {nextGame && (
        <div className="hidden items-center border-l border-line p-5 lg:flex">
          <div className="w-full">
            <NextGame
              game={nextGame}
              teamCode={team.code}
              headingId="header-next-heading"
            />
          </div>
        </div>
      )}
    </section>
  );
}

function CoachBlock({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  const { first, last } = splitName(name);
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-panel ring-2 ring-paper">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt=""
            fill
            sizes="56px"
            className="object-cover object-top"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-ink-muted">
            {first[0]}
            {last[0]}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-ink-muted">Head coach</p>
        <p className="leading-tight">
          {first}{" "}
          <span className="font-display text-xl font-extrabold uppercase">{last}</span>
        </p>
      </div>
    </div>
  );
}

function TeamStat({
  label,
  value,
  title,
  accent = false,
}: {
  label: string;
  value: string;
  title?: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-xs text-ink-muted">{label}</dt>
      <dd
        title={title}
        className={`font-display text-2xl leading-none font-bold tabular-nums sm:text-3xl ${accent ? "text-accent-ink" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}
