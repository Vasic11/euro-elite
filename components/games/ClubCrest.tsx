import Image from "next/image";

import {
  crestBox,
  crestClipped,
  crestScale,
  needsDarkPlate,
} from "@/lib/euroleague/crests";
import type { TeamSummary } from "@/lib/euroleague/types";

/** Plate diameter relative to the crest box. */
const PLATE = 1.12;

/**
 * A club's crest, the one component every crest on a theme surface goes
 * through. The size is the wrapper's (`className`, 32 px by default, as in
 * game rows); `width` is about 2x its largest displayed size (64 for
 * 32 px). The CDN is asked for `width` times the crest's scale, so an
 * enlarged crest (Panathinaikos at 1.4) still gets 2x the size it is drawn
 * at; with no `sizes`, next/image offers that width for 1x screens and twice
 * it for 2x and 3x ones.
 *
 * - Dark crests (`CREST_ON_DARK`: ASVEL, Virtus, ...) get a faint round
 *   plate in the dark theme only; every other crest has none.
 * - Some crest images have a lot of empty space: `crestScale` enlarges those
 *   inside the same box (`crestBox`: absolute top/left/size, no transform,
 *   so the image is drawn sharp at its final size), the layout never moves.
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
  priority = false,
}: {
  team: TeamSummary;
  labelled?: boolean;
  /** Own alt text, e.g. "from Panathinaikos". */
  alt?: string;
  /** Size (and any extra classes) of the box. */
  className?: string;
  /** About 2x the largest displayed size in px; multiplied by the crest's scale. */
  width?: number;
  priority?: boolean;
}) {
  if (!team.crestUrl) return null;
  const scale = crestScale(team.code);
  const box = crestBox(team.code);
  const requested = Math.ceil(width * scale);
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
        width={requested}
        height={requested}
        priority={priority}
        className={
          box ? "absolute max-w-none object-contain" : "relative size-full object-contain"
        }
        style={
          box
            ? { top: box.top, left: box.left, width: box.size, height: box.size }
            : undefined
        }
      />
    </span>
  );
}
