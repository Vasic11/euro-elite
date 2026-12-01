import Image from "next/image";
import Link from "next/link";

import { formatGameDate } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";

/**
 * Jedna utakmica: datum i kolo, domaćin, rezultat (ili "vs"), gost.
 * Pobednički rezultat je narandžast. `highlight` je kod tima iz čijeg ugla gledamo (podebljan).
 *
 * Ceo red vodi na stranicu utakmice: link je na rezultatu, a njegov `::after`
 * pokriva ceo red ("stretched link"). Linkovi klubova su iznad njega
 * (`relative z-10`), jer `<a>` u `<a>` nije dozvoljen.
 */
export function GameRow({
  game,
  highlight,
  ranks,
  from,
}: {
  game: ScheduledGame;
  highlight?: string;
  /** Mesto na tabeli po kodu tima; ako je prosleđeno, prikazuje se "(6)" pored imena. */
  ranks?: Map<string, number>;
  /** Stranica na kojoj je red (`?from=`), da dugme za povratak vrati ovde. */
  from?: string;
}) {
  const homeWon = game.played && game.homeScore > game.awayScore;
  const awayWon = game.played && game.awayScore > game.homeScore;
  const href = `/games/${game.gameCode}${from ? `?from=${encodeURIComponent(from)}` : ""}`;
  const label = game.played
    ? `${game.home.name} ${game.homeScore}, ${game.away.name} ${game.awayScore}: game details`
    : `${game.home.name} vs ${game.away.name}: game details`;

  return (
    <li className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2 rounded-lg bg-paper px-4 py-3 ring-1 ring-line transition-[box-shadow,translate] duration-200 hover:-translate-y-px hover:shadow-[0_6px_18px_-10px_rgb(0_0_0/0.35)] hover:ring-ink/20 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:grid-cols-[9rem_1fr_auto_1fr] sm:px-5">
      <div className="col-span-3 text-xs text-ink-muted sm:col-span-1">
        <p className="font-semibold text-ink">{formatGameDate(game.date)}</p>
        <p>Round {game.round}</p>
      </div>

      <TeamCell
        team={game.home}
        align="right"
        bold={game.home.code === highlight}
        rank={ranks?.get(game.home.code)}
      />

      <Link
        href={href}
        aria-label={label}
        className="rounded-md outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-accent"
      >
        {game.played ? (
          <span className="flex overflow-hidden rounded-md ring-1 ring-line">
            <Score value={game.homeScore} won={homeWon} />
            <Score value={game.awayScore} won={awayWon} />
          </span>
        ) : (
          <span className="block w-[5.5rem] text-center font-display text-lg font-bold text-ink-faint">
            vs
          </span>
        )}
      </Link>

      <TeamCell
        team={game.away}
        align="left"
        bold={game.away.code === highlight}
        rank={ranks?.get(game.away.code)}
      />
    </li>
  );
}

function Score({ value, won }: { value: number; won: boolean }) {
  return (
    <span
      className={`w-11 py-1.5 text-center font-display text-xl font-bold sm:w-14 sm:text-2xl ${
        won ? "bg-accent text-ink" : "bg-paper text-ink-muted"
      }`}
    >
      {value}
    </span>
  );
}

function TeamCell({
  team,
  align,
  bold,
  rank,
}: {
  team: TeamSummary;
  align: "left" | "right";
  bold: boolean;
  rank?: number;
}) {
  return (
    <Link
      href={`/teams/${team.code.toLowerCase()}`}
      // Na telefonu je grb iznad imena (centrirano), na širem ekranu pored imena.
      className={`relative z-10 flex min-w-0 flex-col items-center gap-1 text-center hover:text-accent-ink sm:gap-2.5 ${
        align === "right"
          ? "sm:flex-row-reverse sm:text-right"
          : "sm:flex-row sm:text-left"
      }`}
    >
      {team.crestUrl && (
        <Image
          src={team.crestUrl}
          alt=""
          width={64}
          height={64}
          className="h-8 w-8 shrink-0 object-contain"
        />
      )}
      <span className={`min-w-0 leading-tight ${bold ? "font-bold" : "font-medium"}`}>
        {/* Puno ime na širem ekranu, kratko na telefonu */}
        <span className="hidden sm:inline">{team.name}</span>
        <span className="sm:hidden">{team.shortName}</span>
        {rank != null && (
          <span className="ml-1.5 text-sm font-normal text-ink-faint">({rank})</span>
        )}
      </span>
    </Link>
  );
}
