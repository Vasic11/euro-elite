import { ordinal } from "@/lib/euroleague/format";
import { type ClubRank, rankBar } from "@/lib/stats/teamView";

/** Places shown in orange: the playoff places of the table. */
const TOP = 6;

/** "#7 / 20": the club's place in the league in one stat. */
export function ClubRankLabel({ rank }: { rank: ClubRank | null }) {
  if (!rank) return null;
  const top = rank.rank <= TOP;
  return (
    <span
      className={`rounded-sm px-1 py-px font-display text-xs font-bold whitespace-nowrap tabular-nums ${
        top ? "bg-accent-soft text-accent-ink" : "bg-canvas text-ink-muted"
      }`}
    >
      <span aria-hidden>
        #{rank.rank} <span className="font-semibold">/ {rank.of}</span>
      </span>
      <span className="sr-only">
        , {ordinal(rank.rank)} of {rank.of} in the league
      </span>
    </span>
  );
}

/** A bar as long as the place is good: full for the best club, short for the last. */
export function ClubRankBar({ rank }: { rank: ClubRank | null }) {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-canvas">
      <div
        className={`h-full rounded-full ${rank && rank.rank <= TOP ? "bg-accent" : "bg-ink-faint"}`}
        style={{ width: `${rankBar(rank) * 100}%` }}
      />
    </div>
  );
}
