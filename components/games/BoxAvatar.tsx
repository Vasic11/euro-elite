import { AvatarPhoto, avatarSizes } from "@/components/players/PlayerAvatar";
import { clubColor } from "@/lib/euroleague/clubColors";

/**
 * A 28 px round photo for the box score's first column, on the club color,
 * the face zoomed in like `PlayerAvatar` (`AvatarPhoto`). Always decorative:
 * the name is next to it.
 *
 * The custom loader (`lib/images/cdnLoader.ts`) has EuroLeague's CDN resize
 * the photo, so none of this counts as a Vercel image transformation.
 */
export function BoxAvatar({
  imageUrl,
  name,
  teamCode,
  className = "",
  sizes = avatarSizes(28),
}: {
  imageUrl: string | null;
  name: string;
  teamCode: string;
  className?: string;
  /** `avatarSizes` of the circle's diameter, when `className` resizes it. */
  sizes?: string;
}) {
  return (
    <span
      aria-hidden
      className={`relative size-7 shrink-0 overflow-hidden rounded-full ${className}`}
      style={{ backgroundColor: clubColor(teamCode) }}
    >
      <AvatarPhoto imageUrl={imageUrl} name={name} sizes={sizes} />
    </span>
  );
}
