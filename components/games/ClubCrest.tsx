import Image from "next/image";

import {
  crestClipped,
  crestScale,
  crestTransform,
  needsDarkPlate,
} from "@/lib/euroleague/crests";
import type { TeamSummary } from "@/lib/euroleague/types";

/** Plate diameter relative to the crest box. */
const PLATE = 1.12;

/**
 * A club's crest, the one component every crest on a theme surface goes
 * through. The size is the wrapper's (`className`, 32 px by default, as in
 * game rows); `width` is what the CDN is asked for (2x the size: 64 for
 * 32 px), so lists ask for the same, already cached images.
 *
 * - Dark crests (`CREST_ON_DARK`: ASVEL, Virtus, ...) get a faint round
 *   plate in the dark theme only; every other crest has none.
 * - Some crest images have a lot of empty space: `crestScale` enlarges those
 *   with a transform, inside the same box, so the layout never moves.
 * - A crest whose mark is off-center (`CREST_FOCUS`: Milano) is moved so the
 *   mark is in the middle, and the box clips the rest (the wordmark).
 *
 * Decorative by default (the club's name is next to it); `labelled` gives it
 * the club's name as alt text. Nothing when the club has no crest. Crests on
 * a club-color panel (player photo panel, team card) do not use this: there
 * the plate would sit on the club color, not on the theme. The club page
 * header does, for the same scale and focus fixes at a large size.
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
  const transform = crestTransform(team.code);
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${
        crestClipped(team.code) ? "overflow-hidden" : ""
      } ${className}`}
    >
      {/* Dark crests only, dark theme only (transparent in the light one); the
          plate grows with an enlarged crest so the crest never spills off it */}
      {needsDarkPlate(team.code) && (
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-crest-bg ring-1 ring-crest-ring"
          style={{ transform: `scale(${(PLATE * scale).toFixed(3)})` }}
        />
      )}
      <Image
        src={team.crestUrl}
        alt={alt ?? (labelled ? `${team.name} crest` : "")}
        width={width}
        height={width}
        sizes={sizes}
        priority={priority}
        className="relative size-full object-contain"
        style={transform ? { transform } : undefined}
      />
    </span>
  );
}
