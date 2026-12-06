import Image from "next/image";

import type { TeamSummary } from "@/lib/euroleague/types";

/**
 * A club's crest at 32 px, as in game rows. Always requested at width 64 (2x),
 * so every list asks the CDN for the same, already cached image. Decorative:
 * the club's name is always next to it. Nothing when the club has no crest.
 */
export function ClubCrest({ team }: { team: TeamSummary }) {
  if (!team.crestUrl) return null;
  return (
    <Image
      src={team.crestUrl}
      alt=""
      width={64}
      height={64}
      className="h-8 w-8 shrink-0 object-contain"
    />
  );
}
