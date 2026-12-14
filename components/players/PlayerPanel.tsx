import Image from "next/image";

import { clubColor } from "@/lib/euroleague/clubColors";
import type { Player } from "@/lib/euroleague/types";

import { PlayerImage } from "./PlayerImage";

/**
 * Foto-ploča: igrač na pozadini u boji svog kluba, sa izbledelim grbom.
 * Ništa ne prolazi kroz igrača; kose linije (ugao parketa) su samo u donjem levom uglu.
 * Koriste je kartice, početna i profil, pa izgled ostaje isti svuda.
 *
 * Hover efekat radi preko "group" klase na roditelju (kartici):
 * linije klize, grb postaje vidljiviji, igrač se blago uvećava.
 */
export function PlayerPanel({
  player,
  sizes,
  size = "card",
  frame = "full",
  priority = false,
  decorative = false,
}: {
  /** Only what the panel draws, so a player who left the league fits too. */
  player: Pick<Player, "name" | "imageUrl" | "jerseyNumber" | "team">;
  sizes: string;
  size?: "card" | "hero";
  /**
   * `full`: the whole photo, from the top of the head. `portrait` (profile
   * header): zoomed so the head sits ~8% under the top and the frame is cut
   * at the waist, the same for every player.
   */
  frame?: "full" | "portrait";
  priority?: boolean;
  /** Inside a link that already names the player (see `PlayerImage`). */
  decorative?: boolean;
}) {
  const hero = size === "hero";
  // Without a photo the silhouette keeps its own framing.
  const portrait = frame === "portrait" && player.imageUrl != null;

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: clubColor(player.team.code) }}
    >
      {/* Svetlo iz gornjeg desnog ugla i senka pri dnu, da boja ne bude ravna */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(120%_90%_at_90%_0%,rgb(255_255_255/0.3),transparent_60%)]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/30 to-transparent"
      />

      {player.team.crestUrl && (
        <Image
          src={player.team.crestUrl}
          alt=""
          width={hero ? 640 : 320}
          height={hero ? 640 : 320}
          className={`pointer-events-none absolute object-contain opacity-20 transition-opacity duration-500 group-hover:opacity-35 ${
            hero
              ? "-top-8 -right-12 h-[380px] w-[380px]"
              : "-top-4 -right-8 h-[180px] w-[180px]"
          }`}
        />
      )}

      {/* Kose linije u uglu: narandžasta (boja sajta) i bela */}
      <div
        aria-hidden
        className="absolute -bottom-3 left-6 flex [transform:skewX(-24deg)] gap-2 transition-transform duration-500 ease-out group-hover:[transform:skewX(-24deg)_translateX(14px)]"
      >
        <span className={`block bg-accent ${hero ? "h-56 w-5" : "h-32 w-3"}`} />
        <span className={`block bg-white/50 ${hero ? "h-56 w-2" : "h-32 w-1.5"}`} />
      </div>

      {player.jerseyNumber && (
        <span
          aria-hidden
          className={`absolute right-4 bottom-2 font-display leading-none font-extrabold text-transparent ${
            hero ? "text-[8rem]" : "text-6xl"
          }`}
          style={{ WebkitTextStroke: "1.5px rgb(255 255 255 / 0.35)" }}
        >
          {player.jerseyNumber}
        </span>
      )}

      {/*
        full: space above the head, the photo starts a little under the top.
        portrait (profile header): every API photo is 3:4, head from ~4% of
        its height, the shorts' waistband at ~88%, sometimes an empty strip
        below; 95% of figures leave >= 8% free on each side. A 3:4 box sized
        from the panel's height puts the head near the top and the waist on
        the bottom edge: 110% from `sm` (a 3:4 panel, ~5% cut per side, only
        empty space), 105% on a phone, where the panel is narrower than 3:4
        and a bigger zoom would cut the shoulders.
      */}
      <div
        className={
          portrait
            ? "absolute top-[2%] left-1/2 aspect-[3/4] h-[105%] -translate-x-1/2 sm:top-[3%] sm:h-[110%]"
            : `absolute inset-x-0 bottom-0 ${hero ? "top-[4%]" : "top-[5%]"}`
        }
      >
        <PlayerImage
          src={player.imageUrl}
          name={player.name}
          sizes={sizes}
          decorative={decorative}
          priority={priority}
          position={portrait ? "bottom" : "top"}
          className="drop-shadow-[0_10px_18px_rgb(0_0_0/0.3)] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      </div>
    </div>
  );
}
