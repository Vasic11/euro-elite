import { Skeleton } from "@/components/ui/Skeleton";
import type { TeamSummary } from "@/lib/euroleague/types";

import { ClubCrest } from "./ClubCrest";

export type RowResult = "won" | "lost" | null;

/**
 * One club's line in a `MatchRow`: crest, name (with its table place) and
 * score. The winner is bold, the loser muted. No hooks: the row draws it for
 * a played game, `LiveRowSide` for one not yet played.
 */
export function MatchRowSide({
  team,
  score,
  result,
  highlight,
  rank,
  missing,
}: {
  team: TeamSummary;
  score: number | null;
  result: RowResult;
  highlight: boolean;
  rank?: number;
  /** A live game without any score: the first answer is on its way, or there is none. */
  missing?: "loading" | "unavailable";
}) {
  const weight = result === "won" ? "font-bold" : "font-medium";
  return (
    <span
      className={`flex h-[1.375rem] min-w-0 items-center gap-2 ${
        result === "lost" ? "text-ink-muted" : "text-ink"
      }`}
    >
      <ClubCrest team={team} className="size-5" width={40} />
      <span
        className={`min-w-0 flex-1 truncate text-[15px] leading-tight ${
          highlight ? "font-bold" : weight
        }`}
      >
        {team.shortName}
        {rank != null && (
          <span className="ml-1.5 text-sm font-normal text-ink-faint tabular-nums">
            ({rank})
          </span>
        )}
      </span>
      {score != null && (
        <span
          className={`shrink-0 font-display text-lg leading-tight tabular-nums ${weight}`}
        >
          {score}
        </span>
      )}
      {score == null && missing === "loading" && <Skeleton className="h-3.5 w-5" />}
      {score == null && missing === "unavailable" && (
        <span className="shrink-0 text-ink-faint">–</span>
      )}
    </span>
  );
}
