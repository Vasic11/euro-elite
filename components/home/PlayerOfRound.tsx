import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { PlayerPanel } from "@/components/players/PlayerPanel";
import type { RoundStar } from "@/lib/data/home";
import { splitName } from "@/lib/euroleague/format";

/**
 * The best single game of the round: photo on the club color, name,
 * club and opponent, PIR large, then points, rebounds and assists. The whole
 * card is one link to the player (when he is still on a roster). While the
 * round is still being played, a line above the card says so.
 */
export function PlayerOfRound({ star }: { star: RoundStar }) {
  const { first, last } = splitName(star.person.name);
  const { line } = star;

  const body = (
    <>
      {/* Narrower photo on a phone, so the text column keeps its width at 320 px.
          The panel is as tall as the card (flex stretch) and uses the profile
          header's portrait frame: the photo sits on the panel's bottom edge,
          cut at the waist, its 3:4 box wider than the panel, so there is no
          gap under or beside the player. `sizes` is that box's width
          (0.85 x the panel's height), so 2x screens get a sharp photo. */}
      <div className="relative min-h-36 w-24 shrink-0 min-[360px]:w-28 sm:w-36">
        <PlayerPanel
          player={star.person}
          sizes="(min-width: 640px) 192px, 160px"
          frame="portrait"
          priority
          decorative
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
        {/* Both name lines in the display face, so their left edges line up */}
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight font-semibold text-ink-muted">
            {first}
          </p>
          <p className="truncate font-display text-3xl leading-[0.95] font-extrabold uppercase transition-colors group-hover:text-accent-ink">
            {last}
          </p>
          <p className="mt-2 flex min-w-0 items-center gap-1.5 text-sm text-ink-muted">
            <ClubCrest team={star.team} className="size-5" width={40} />
            <span className="truncate">
              {star.team.shortName} {star.won ? "beat" : "lost to"}{" "}
              {star.opponent.shortName}
            </span>
          </p>
        </div>

        {/* Wraps rather than overflowing if the text is enlarged */}
        <dl className="flex flex-wrap items-end gap-x-3 gap-y-2 sm:gap-x-4">
          <div className="flex flex-col-reverse">
            <dt className="text-xs text-ink-muted">PIR</dt>
            <dd className="font-display text-4xl leading-none font-extrabold text-accent-ink tabular-nums sm:text-5xl">
              {line.pir}
            </dd>
          </div>
          <Stat label="PTS" value={line.points} />
          <Stat label="REB" value={line.rebounds} />
          <Stat label="AST" value={line.assists} />
        </dl>
      </div>
    </>
  );

  const className = "group flex overflow-hidden rounded-lg bg-paper ring-1 ring-line";
  const card = star.href ? (
    <Link
      href={star.href}
      className={`${className} transition-shadow duration-200 outline-none hover:ring-ink/25 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none`}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );

  if (!star.progress) return card;
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink-muted">
        <span className="font-semibold text-ink">Round {star.round}</span> · so far (
        {star.progress.played} of {star.progress.total} games)
      </p>
      {card}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="font-display text-2xl leading-none font-bold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
