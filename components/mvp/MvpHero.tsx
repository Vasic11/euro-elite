import Link from "next/link";
import type { CSSProperties } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { avatarSizes, PlayerAvatar } from "@/components/players/PlayerAvatar";
import type { MvpEntry } from "@/lib/data/mvp";
import { clubSurface, LIGHT_TEXT } from "@/lib/euroleague/clubColors";
import { formatStat, ordinal } from "@/lib/euroleague/format";

/**
 * The leader of a race as a big card. On his club's color when every line of
 * text on it reaches 4.5:1 (`clubSurface`: white or dark text, all one solid
 * color); otherwise on our card with an orange edge. Both carry the club crest
 * large and faint as a watermark. The whole card is one link to the player.
 */
export function MvpHero({ entry, kind }: { entry: MvpEntry; kind: "month" | "season" }) {
  const surface = clubSurface(entry.team.code);
  const style: CSSProperties | undefined = surface
    ? { backgroundColor: surface.background, color: surface.text }
    : undefined;
  const label = kind === "month" ? "Leads the month" : "Leads the season";
  const facts = [
    { value: formatStat(entry.avgPir), label: "PIR" },
    { value: formatStat(entry.avgPoints), label: "PTS" },
    { value: `${entry.games}/${entry.teamGames}`, label: "games" },
    kind === "month"
      ? { value: `${entry.teamWins}-${entry.teamGames - entry.teamWins}`, label: "team" }
      : { value: entry.teamRank ? ordinal(entry.teamRank) : "—", label: "in table" },
  ];

  const body = (
    <>
      {/* ClubCrest's own box is `relative`, so the watermark is placed by this wrapper.
          On a club color it may only push the background away from the text:
          multiply only darkens (white text), screen only lightens (dark text),
          so the checked contrast never drops under it. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute -right-8 -bottom-10 ${
          !surface
            ? "opacity-10"
            : surface.text === LIGHT_TEXT
              ? "opacity-50 mix-blend-multiply"
              : "opacity-50 mix-blend-screen"
        }`}
      >
        <ClubCrest team={entry.team} width={256} className="size-44 sm:size-52" />
      </span>
      {!surface && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-accent" />
      )}
      <span className="relative flex items-center gap-4">
        <PlayerAvatar
          imageUrl={entry.imageUrl}
          name={entry.name}
          teamCode={entry.team.code}
          sizeClass="size-14 sm:size-20 ring-2 ring-current/25"
          sizes={avatarSizes(56, 80)}
        />
        <span className="min-w-0 flex-1">
          <span
            className={`block font-display text-sm font-bold tracking-wide uppercase ${
              surface ? "" : "text-accent-ink"
            }`}
          >
            1 · {label}
            {entry.leagueWinner && " · League MVP"}
          </span>
          <span className="block font-display text-2xl leading-tight font-extrabold [overflow-wrap:anywhere] sm:text-3xl">
            {entry.name}
          </span>
          <span className="mt-0.5 block truncate text-sm font-medium">
            {entry.team.shortName}
          </span>
        </span>
        {/* Under `sm` the index leads the numbers row instead, so the name keeps the width */}
        <span className="hidden shrink-0 text-right sm:block">
          <span className="block font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl">
            {entry.index.toFixed(1)}
          </span>
          <span className="text-xs font-medium">index</span>
        </span>
      </span>
      <span className="relative mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        <span className="whitespace-nowrap sm:hidden">
          <span className="font-display text-3xl leading-none font-extrabold tabular-nums">
            {entry.index.toFixed(1)}
          </span>{" "}
          index
        </span>
        {facts.map((f) => (
          <span key={f.label} className="whitespace-nowrap">
            <span className="font-display text-lg font-bold tabular-nums">{f.value}</span>{" "}
            {f.label}
          </span>
        ))}
      </span>
    </>
  );

  const className = `relative block overflow-hidden rounded-lg p-4 sm:p-5 ${
    surface ? "ring-1 ring-ink/10" : "bg-paper ring-1 ring-line"
  }`;
  return entry.href ? (
    <Link
      href={entry.href}
      style={style}
      className={`${className} transition-[box-shadow,translate] duration-200 outline-none hover:-translate-y-px hover:shadow-[0_8px_22px_-12px_rgb(0_0_0/0.45)] focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
    >
      {body}
    </Link>
  ) : (
    <div style={style} className={className}>
      {body}
    </div>
  );
}
