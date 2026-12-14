import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { TREND_UI, TrendArrow } from "@/components/players/form/trend";
import { VenueIcon } from "@/components/players/log/VenueIcon";
import { MissedGameBadge } from "@/components/players/MissedGameBadge";
import { OutBadge } from "@/components/players/OutBadge";
import { PlayerPanel } from "@/components/players/PlayerPanel";
import {
  ageFrom,
  formatGameDate,
  formatStat,
  POSITION_LABEL,
  splitName,
} from "@/lib/euroleague/format";
import type { Player } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { formatCount } from "@/lib/stats/countFormat";
import type { FormSummary } from "@/lib/stats/form";

/**
 * Top of the profile: photo panel, name, club (full name from `lg`, short
 * below, as in the standings) and only the facts we have, no empty "—".
 * From `lg` its right part holds the next game and the form mark (the Form
 * card's default window); below `lg` the next game is a card of the Overview.
 */
export function PlayerHeader({
  player,
  next,
  form,
}: {
  player: Player;
  next?: ScheduledGame;
  form: (FormSummary & { window: number }) | null;
}) {
  const { first, last } = splitName(player.name);
  const age = ageFrom(player.birthDate);
  const facts: [string, string][] = [];
  if (player.position) facts.push(["Position", POSITION_LABEL[player.position]]);
  if (player.jerseyNumber) facts.push(["Number", `#${player.jerseyNumber}`]);
  if (player.country) facts.push(["Nationality", player.country]);
  if (age != null) facts.push(["Age", String(age)]);
  if (player.heightCm) facts.push(["Height", `${player.heightCm} cm`]);

  return (
    <header className="flex items-stretch gap-4 overflow-hidden rounded-lg bg-paper ring-1 ring-line sm:gap-6">
      {/*
        The portrait frame is drawn ~0.86x the panel's height wide: ~190-210 px
        on a computer (144 px: same files as the home page's player of the
        round, 384 px on a 2x screen) and ~210-240 px in the tall phone panel,
        where 240 px picks the 640/750 px files the player cards already use.
      */}
      <div className="relative w-28 shrink-0 sm:w-36">
        <PlayerPanel
          player={player}
          sizes="(min-width: 640px) 144px, 240px"
          frame="portrait"
          priority
          decorative
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-4 pr-4 sm:py-6 sm:pr-6">
        <div>
          {player.outSince ? (
            <OutBadge since={player.outSince} className="mb-2" />
          ) : (
            player.missedLastGame && <MissedGameBadge className="mb-2" />
          )}
          <p className="text-lg leading-tight text-ink-muted sm:text-xl">{first}</p>
          <h1 className="font-display text-4xl leading-[0.9] font-extrabold break-words uppercase sm:text-6xl">
            {last}
          </h1>
          <p className="mt-2 flex items-center gap-2 font-semibold">
            <ClubCrest team={player.team} width={56} className="size-7 shrink-0" />
            <Link
              href={`/teams/${player.team.code.toLowerCase()}`}
              className="min-w-0 truncate hover:text-accent-ink hover:underline"
            >
              <span className="lg:hidden">{player.team.shortName}</span>
              <span className="hidden lg:inline">{player.team.name}</span>
            </Link>
          </p>
        </div>

        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-5 gap-y-2">
            {facts.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {(next || form) && (
        <div className="hidden w-72 shrink-0 flex-col justify-center gap-5 border-l border-line p-6 lg:flex">
          {next && <HeaderNextGame game={next} teamCode={player.team.code} />}
          {form && <HeaderForm form={form} />}
        </div>
      )}
    </header>
  );
}

function HeaderNextGame({
  game: g,
  teamCode,
}: {
  game: ScheduledGame;
  teamCode: string;
}) {
  const home = g.home.code === teamCode;
  const opponent = home ? g.away : g.home;
  const when = formatGameDate(g.date);
  return (
    <Link
      href={`/games/${g.gameCode}`}
      aria-label={`Next game. ${home ? "Home" : "Away"} against ${opponent.name}, round ${g.round}, ${when}`}
      className="group block"
    >
      <p className="flex justify-between gap-3 text-xs text-ink-muted">
        <span className="font-semibold tracking-wide uppercase">Next game</span>
        <span>Round {g.round}</span>
      </p>
      <p className="mt-1.5 flex min-w-0 items-center gap-2 font-semibold">
        <VenueIcon home={home} />
        <ClubCrest team={opponent} className="size-7 shrink-0" width={56} />
        <span className="min-w-0 truncate font-display text-lg leading-tight group-hover:text-accent-ink">
          {opponent.shortName}
        </span>
      </p>
      <p className="mt-1 text-sm tabular-nums">{when}</p>
    </Link>
  );
}

function HeaderForm({ form }: { form: FormSummary & { window: number } }) {
  const trend = TREND_UI[form.trend];
  return (
    <div>
      <p className="flex justify-between gap-3 text-xs text-ink-muted">
        <span className="font-semibold tracking-wide uppercase">Form</span>
        <span>Last {form.games}</span>
      </p>
      <p
        className={`mt-1.5 flex items-center gap-1 font-display text-2xl leading-none font-bold ${trend.className}`}
      >
        <TrendArrow trend={form.trend} className="size-4" />
        {trend.label}
        <span className="ml-1 tabular-nums">
          {formatCount(form.delta, { signed: true })}
        </span>
      </p>
      <p className="mt-1 text-sm text-ink-muted tabular-nums">
        PIR {formatStat(form.formPir)} vs {formatStat(form.formPir - form.delta)} season
      </p>
    </div>
  );
}
