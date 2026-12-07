import Image from "next/image";

import { crestScale } from "@/lib/euroleague/crests";
import type { TeamSummary } from "@/lib/euroleague/types";

/** Plate diameter relative to the crest box. */
const PLATE = 1.24;

/**
 * A club's crest, the one component every crest on a theme surface goes
 * through. The size is the wrapper's (`className`, 32 px by default, as in
 * game rows); `width` is what the CDN is asked for (2x the size: 64 for
 * 32 px), so lists ask for the same, already cached images.
 *
 * - Behind it a round plate (`crest-bg`): transparent in the light theme, a
 *   faint light disc in the dark one, so dark crests (ASVEL) stay visible.
 * - Some crest images have a lot of empty space: `crestScale` enlarges those
 *   with a transform, inside the same box, so the layout never moves.
 *
 * Decorative by default (the club's name is next to it); `labelled` gives it
 * the club's name as alt text. Nothing when the club has no crest. Crests on
 * a club-color panel (player photo panel, team card and header) do not use
 * this: there the plate would sit on the club color, not on the theme.
 */
export function ClubCrest({
  team,
  labelled = false,
  alt,
  className = "size-8",
  width = 64,
  sizes,
  priority = false,
}: {
  team: TeamSummary;
  labelled?: boolean;
  /** Own alt text, e.g. "from Panathinaikos". */
  alt?: string;
  /** Size (and any extra classes) of the box. */
  className?: string;
  /** Requested image width in px, about 2x the displayed size. */
  width?: number;
  sizes?: string;
  priority?: boolean;
}) {
  if (!team.crestUrl) return null;
  const scale = crestScale(team.code);
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
    >
      {/* The plate grows with an enlarged crest, so the crest never spills off it */}
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-crest-bg"
        style={{ transform: `scale(${(PLATE * scale).toFixed(3)})` }}
      />
      <Image
        src={team.crestUrl}
        alt={alt ?? (labelled ? `${team.name} crest` : "")}
        width={width}
        height={width}
        sizes={sizes}
        priority={priority}
        className="relative size-full object-contain"
        style={scale === 1 ? undefined : { transform: `scale(${scale})` }}
      />
    </span>
  );
}
