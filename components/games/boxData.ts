import type { TeamSummary } from "@/lib/euroleague/types";
import { statRow } from "@/lib/stats/boxScore";
import type { TeamBox } from "@/lib/stats/game";

import type { MobileBoxTeam } from "./BoxScoreMobile";

/**
 * One team's box score as the phone table needs it (serializable props).
 * Used by the game page (database) and the live box score (`onCourt`).
 */
export function mobileBoxTeam(
  team: TeamSummary,
  box: TeamBox,
  headshots: Map<string, string | null>,
  onCourt?: Set<string>,
): MobileBoxTeam {
  return {
    team,
    played: box.played.map((p) => ({
      personCode: p.personCode,
      name: p.name,
      dorsal: p.dorsal,
      started: p.line.started,
      imageUrl: headshots.get(p.personCode) ?? null,
      row: statRow([p.line], "totals", true)!,
      ...(onCourt ? { onCourt: onCourt.has(p.personCode) } : {}),
    })),
    dnp: box.dnp.map((p) => ({
      personCode: p.personCode,
      name: p.name,
      dorsal: p.dorsal,
    })),
    total: box.total,
  };
}
