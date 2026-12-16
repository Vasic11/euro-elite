import Link from "next/link";
import type { CSSProperties } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { CrestWatermark } from "@/components/games/CrestWatermark";
import { PlayerPanel } from "@/components/players/PlayerPanel";
import type { RoundStar } from "@/lib/data/home";
import { clubSurface, mutedText } from "@/lib/euroleague/clubColors";
import { splitName } from "@/lib/euroleague/format";

/**
 * The best single game of the last round as a hero card, like the MVP leader:
 * on the club's color when its text reaches 4.5:1 (`clubSurface`, all text in
 * that one checked color, secondary lines `mutedText`), the club crest as a
 * watermark on the right; otherwise our card with an orange edge. Photo on
 * the left, PIR large, then points, rebounds and assists. The whole card is
 * one link to the player (when he is still on a roster).
 */
export function PlayerOfRound({ star }: { star: RoundStar }) {
  const { first, last } = splitName(star.person.name);
  const { line } = star;
  const surface = clubSurface(star.team.code);
  const muted: CSSProperties | undefined = surface
    ? { color: mutedText(surface) }
    : undefined;
  const mutedClass = surface ? "" : "text-ink-muted";

  const body = (
    <>
      <CrestWatermark
        team={star.team}
        surface={surface}
        className="-right-10 -bottom-12 size-48 sm:size-60"
      />
      {!surface && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-accent" />
      )}

      {/* Narrower photo on a phone, so the text column keeps its width at 320 px */}
      <div className="relative aspect-[4/5] w-24 shrink-0 min-[360px]:w-28 sm:w-36">
        <PlayerPanel player={star.person} sizes="144px" priority decorative />
      </div>

      <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
        {/* Both name lines in the display face, so their left edges line up */}
        <div className="min-w-0">
          <p
            className={`truncate font-display text-lg leading-tight font-semibold ${mutedClass}`}
            style={muted}
          >
            {first}
          </p>
          <p
            className={`truncate font-display text-3xl leading-[0.95] font-extrabold uppercase ${
              surface ? "" : "transition-colors group-hover:text-accent-ink"
            }`}
          >
            {last}
          </p>
          <p
            className={`mt-2 flex min-w-0 items-center gap-1.5 text-sm ${mutedClass}`}
            style={muted}
          >
            {/* On the club color the watermark already names the club */}
            {!surface && <ClubCrest team={star.team} className="size-5" width={40} />}
            <span className="truncate">
              {star.team.shortName} {star.won ? "beat" : "lost to"}{" "}
              {star.opponent.shortName}
            </span>
          </p>
        </div>

        {/* Wraps rather than overflowing if the text is enlarged */}
        <dl className="flex flex-wrap items-end gap-x-3 gap-y-2 sm:gap-x-4">
          <div className="flex flex-col-reverse">
            <dt className={`text-xs ${mutedClass}`} style={muted}>
              PIR
            </dt>
            <dd
              className={`font-display text-4xl leading-none font-extrabold tabular-nums sm:text-5xl ${
                surface ? "" : "text-accent-ink"
              }`}
            >
              {line.pir}
            </dd>
          </div>
          <Stat label="PTS" value={line.points} mutedClass={mutedClass} muted={muted} />
          <Stat label="REB" value={line.rebounds} mutedClass={mutedClass} muted={muted} />
          <Stat label="AST" value={line.assists} mutedClass={mutedClass} muted={muted} />
        </dl>
      </div>
    </>
  );

  const style: CSSProperties | undefined = surface
    ? { backgroundColor: surface.background, color: surface.text }
    : undefined;
  const className = `group relative flex overflow-hidden rounded-lg ring-1 ${
    surface ? "ring-ink/10" : "bg-paper ring-line"
  }`;
  return star.href ? (
    <Link
      href={star.href}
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

function Stat({
  label,
  value,
  mutedClass,
  muted,
}: {
  label: string;
  value: number;
  mutedClass: string;
  muted: CSSProperties | undefined;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className={`text-xs ${mutedClass}`} style={muted}>
        {label}
      </dt>
      <dd className="font-display text-2xl leading-none font-bold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
