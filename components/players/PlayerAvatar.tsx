import { PlayerImage } from "@/components/players/PlayerImage";
import { clubColor } from "@/lib/euroleague/clubColors";

/**
 * Round photo on the club color, 44 px on a phone and 64 px on desktop. The
 * headshots are 3:4 portraits down to the chest, so the photo is enlarged from
 * its top edge to fill the circle with the face instead of the jersey. Without
 * a photo, the silhouette from `PlayerImage` (not enlarged). Always decorative:
 * the name next to it is in the same link.
 *
 * Shared by the game leaders and the MVP race, with the same `sizes`, so the
 * same CDN widths are requested everywhere.
 */
export function PlayerAvatar({
  imageUrl,
  name,
  teamCode,
  sizeClass = "size-11 sm:size-16",
}: {
  imageUrl: string | null;
  name: string;
  teamCode: string;
  /** Size classes of the circle (default 44 px, 64 px from `sm`). */
  sizeClass?: string;
}) {
  return (
    <span
      className={`relative shrink-0 overflow-hidden rounded-full ${sizeClass}`}
      style={{ backgroundColor: clubColor(teamCode) }}
    >
      <PlayerImage
        src={imageUrl}
        name={name}
        decorative
        // The photo is drawn 1.5x the circle (66 / 96 px), so on a 2x screen
        // the srcset picks 192 px (`imageSizes`), never the 750 px original.
        sizes="(min-width: 640px) 96px, 66px"
        className={imageUrl ? "origin-top scale-150" : ""}
      />
    </span>
  );
}
