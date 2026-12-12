import { ClubCrest } from "@/components/games/ClubCrest";
import { clubColor } from "@/lib/euroleague/clubColors";
import type { TeamSummary } from "@/lib/euroleague/types";

/**
 * Home on the left, away on the right: the header of every "one row per stat"
 * comparison of the game center (season comparison, leaders, team stats).
 * One component, so they all look the same: crest 48 px on a phone and 64 px
 * in a wide box, short name in a narrow box and full name in a wide one
 * (container queries: a narrow column on desktop looks like a phone).
 */
export function ClubsHeader({ home, away }: { home: TeamSummary; away: TeamSummary }) {
  return (
    // A size container, so a narrow column gets the phone look on desktop too.
    <div className="@container">
      <div className="grid grid-cols-2 gap-4 border-b border-line pb-4">
        <Club team={home} align="left" />
        <Club team={away} align="right" />
      </div>
    </div>
  );
}

function Club({ team, align }: { team: TeamSummary; align: "left" | "right" }) {
  return (
    <div
      className={`flex min-w-0 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <span
        aria-hidden
        className="h-10 w-1.5 shrink-0 rounded-full @lg:h-14"
        style={{ backgroundColor: clubColor(team.code) }}
      />
      <ClubCrest
        team={team}
        width={64}
        sizes="(min-width: 640px) 64px, 48px"
        className="size-12 @lg:size-16"
      />
      <span className="min-w-0">
        <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">
          {align === "left" ? "Home" : "Away"}
        </span>
        <span className="block font-display text-lg leading-tight font-extrabold uppercase @lg:text-2xl">
          <span className="@2xl:hidden">{team.shortName}</span>
          <span className="hidden @2xl:inline">{team.name}</span>
        </span>
      </span>
    </div>
  );
}
