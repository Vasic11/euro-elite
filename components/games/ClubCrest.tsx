import Image from "next/image";

import type { TeamSummary } from "@/lib/euroleague/types";

/**
 * A club's crest at 32 px, as in game rows. Always requested at width 64 (2x),
 * so every list asks the CDN for the same, already cached image. Decorative by
 * default (the club's name is next to it); pass `labelled` to give it the
 * club's name as alt text. Nothing when the club has no crest.
 */
export function ClubCrest({
  team,
  labelled = false,
}: {
  team: TeamSummary;
  labelled?: boolean;
}) {
  if (!team.crestUrl) return null;
  return (
    <Image
      src={team.crestUrl}
      alt={labelled ? `${team.name} crest` : ""}
      width={64}
      height={64}
      className="h-8 w-8 shrink-0 object-contain"
    />
  );
}
