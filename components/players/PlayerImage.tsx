import Image from "next/image";

import { splitName } from "@/lib/euroleague/format";

/**
 * Slika igrača preko next/image (automatski smanjuje i kešira slike).
 * Slike iz API-ja su isečene figure sa providnom pozadinom, ali sa različito
 * mnogo praznog prostora na dnu. Zato sliku popunjavamo od vrha (object-cover,
 * object-top): igrač uvek dodiruje dno ploče, a višak se odseca ispod kadra.
 * Ako slike nema, prikazujemo zamensku (`PlayerSilhouette`).
 */
export function PlayerImage({
  src,
  name,
  sizes,
  className = "",
  priority = false,
}: {
  src: string | null;
  name: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) return <PlayerSilhouette name={name} className={className} />;

  return (
    <Image
      src={src}
      alt={name}
      fill
      sizes={sizes}
      priority={priority}
      className={`object-cover object-top ${className}`}
    />
  );
}

/**
 * Zamenska slika: silueta (glava i ramena) stoji na dnu ploče kao prava slika,
 * a inicijali su na grudima, kao štampa na dresu. Boju kluba daje ploča ispod
 * (`PlayerPanel`). Veličine su u `cqw` (širina ploče), pa izgleda isto na
 * kartici i na velikoj ploči profila.
 */
function PlayerSilhouette({ name, className }: { name: string; className: string }) {
  const { first, last } = splitName(name);
  const initials = `${first.at(0) ?? ""}${last.at(0) ?? ""}`.toUpperCase();

  return (
    <div
      role="img"
      aria-label={name}
      className={`@container absolute inset-0 ${className}`}
    >
      <svg
        viewBox="0 0 200 200"
        preserveAspectRatio="xMidYMax meet"
        className="absolute inset-x-0 bottom-0 mx-auto h-[86%] w-full"
        aria-hidden
      >
        {/* Opacity on the group, so overlapping shapes read as one figure */}
        <g className="fill-white opacity-20">
          <ellipse cx="100" cy="64" rx="31" ry="36" />
          <path d="M86 92h28l3 30H83z" />
          <path d="M8 200c3-50 32-80 92-82 60 2 89 32 92 82z" />
        </g>
      </svg>
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-[11%] text-center font-display text-[17cqw] leading-none font-extrabold tracking-tight text-white/90 [text-shadow:0_2px_12px_rgb(0_0_0/0.25)]"
      >
        {initials}
      </span>
    </div>
  );
}
