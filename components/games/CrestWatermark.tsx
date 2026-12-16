import type { ClubSurface } from "@/lib/euroleague/clubColors";
import { LIGHT_TEXT } from "@/lib/euroleague/clubColors";
import type { TeamSummary } from "@/lib/euroleague/types";

import { ClubCrest } from "./ClubCrest";

/**
 * A club's crest, large and faint, behind a card's content (MVP leader,
 * player of the round, featured game). Place it with `className` (absolute
 * offsets and size); the card needs `relative overflow-hidden`.
 *
 * On a club color (`surface`) it may only push the background away from the
 * text: multiply only darkens (white text), screen only lightens (dark text),
 * so the contrast `clubSurface` checked never drops under it. On our own
 * surface it is just faint (`faint`, 10% by default).
 */
export function CrestWatermark({
  team,
  surface,
  className,
  faint = "opacity-10",
}: {
  team: TeamSummary;
  surface: ClubSurface | null;
  /** Position and size, e.g. "-right-8 -bottom-10 size-44". */
  className: string;
  faint?: string;
}) {
  const blend = !surface
    ? faint
    : surface.text === LIGHT_TEXT
      ? "opacity-50 mix-blend-multiply"
      : "opacity-50 mix-blend-screen";
  // ClubCrest's own box is `relative`, so this wrapper does the placing.
  return (
    <span aria-hidden className={`pointer-events-none absolute ${blend} ${className}`}>
      <ClubCrest team={team} width={256} className="size-full" />
    </span>
  );
}
