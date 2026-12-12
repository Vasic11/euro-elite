import { PlayerImage } from "@/components/players/PlayerImage";
import { clubColor } from "@/lib/euroleague/clubColors";

/**
 * A 28 px round photo for the box score's first column, on the club color,
 * enlarged from the top like `PlayerAvatar` so the face fills the circle.
 * Always decorative: the name is next to it.
 *
 * `sizes="66px"` is what `PlayerAvatar` asks for on a phone, so the srcset
 * requests the same widths that are already cached on EuroLeague's CDN. The
 * custom loader (`lib/images/cdnLoader.ts`) has that CDN resize the photo,
 * so none of this counts as a Vercel image transformation.
 */
export function BoxAvatar({
  imageUrl,
  name,
  teamCode,
  className = "",
}: {
  imageUrl: string | null;
  name: string;
  teamCode: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`relative size-7 shrink-0 overflow-hidden rounded-full ${className}`}
      style={{ backgroundColor: clubColor(teamCode) }}
    >
      <PlayerImage
        src={imageUrl}
        name={name}
        decorative
        sizes="66px"
        className={imageUrl ? "origin-top scale-150" : ""}
      />
    </span>
  );
}
