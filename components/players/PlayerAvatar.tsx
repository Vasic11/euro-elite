import { PlayerImage } from "@/components/players/PlayerImage";
import { clubColor } from "@/lib/euroleague/clubColors";

/** The photo inside a round avatar is drawn this much wider than the circle. */
const FACE_ZOOM = 1.5;

/**
 * `sizes` for a round avatar: the photo is drawn 1.5x the circle, so ask for
 * 1.5x its diameter (`base` px, `sm` px from 640 px up). next/image then picks
 * 2x / 3x from the srcset on retina screens.
 */
export function avatarSizes(base: number, sm?: number): string {
  const px = (d: number) => `${Math.round(d * FACE_ZOOM)}px`;
  return sm ? `(min-width: 640px) ${px(sm)}, ${px(base)}` : px(base);
}

/**
 * The photo of a round avatar, enlarged from its top edge so the face fills
 * the circle instead of the jersey. The box is 150% of the circle, centered,
 * from the top (absolute size, no CSS transform, as `crestBox` does for
 * crests), so the CDN file is drawn at its final size, never stretched.
 * Without a photo, the silhouette fills the circle (not enlarged).
 */
export function AvatarPhoto({
  imageUrl,
  name,
  sizes,
}: {
  imageUrl: string | null;
  name: string;
  sizes: string;
}) {
  if (!imageUrl) return <PlayerImage src={null} name={name} decorative sizes={sizes} />;
  return (
    <span className="absolute top-0 left-[-25%] size-[150%]">
      <PlayerImage src={imageUrl} name={name} decorative sizes={sizes} />
    </span>
  );
}

/**
 * Round photo on the club color, 44 px on a phone and 64 px on desktop. The
 * headshots are 3:4 portraits down to the chest, so the face is zoomed in
 * (`AvatarPhoto`). Always decorative: the name next to it is in the same link.
 *
 * `sizes` must follow `sizeClass`: pass `avatarSizes(...)` with the circle's
 * diameters whenever `sizeClass` changes.
 */
export function PlayerAvatar({
  imageUrl,
  name,
  teamCode,
  sizeClass = "size-11 sm:size-16",
  sizes = avatarSizes(44, 64),
}: {
  imageUrl: string | null;
  name: string;
  teamCode: string;
  /** Size classes of the circle (default 44 px, 64 px from `sm`). */
  sizeClass?: string;
  /** `avatarSizes` of the circle's diameters in `sizeClass`. */
  sizes?: string;
}) {
  return (
    <span
      className={`relative shrink-0 overflow-hidden rounded-full ${sizeClass}`}
      style={{ backgroundColor: clubColor(teamCode) }}
    >
      <AvatarPhoto imageUrl={imageUrl} name={name} sizes={sizes} />
    </span>
  );
}
