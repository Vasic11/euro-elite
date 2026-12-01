import Image from "next/image";
import type { ReactNode } from "react";

import { clubColor } from "@/lib/euroleague/clubColors";
import type { TeamSummary } from "@/lib/euroleague/types";

/** A white card with a title, like the other sections of the site. */
export function Card({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl leading-none font-extrabold uppercase">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

type HeaderSize = "md" | "lg";

function Side({
  team,
  align,
  size,
}: {
  team: TeamSummary;
  align: "left" | "right";
  size: HeaderSize;
}) {
  const lg = size === "lg";
  return (
    <div
      className={`flex min-w-0 items-center ${lg ? "gap-3" : "gap-2"} ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <span
        aria-hidden
        className={`w-1.5 shrink-0 rounded-full ${lg ? "h-10 sm:h-14" : "h-6"}`}
        style={{ backgroundColor: clubColor(team.code) }}
      />
      {team.crestUrl && (
        <Image
          src={team.crestUrl}
          alt=""
          width={lg ? 128 : 64}
          height={lg ? 128 : 64}
          className={`shrink-0 object-contain ${lg ? "size-12 sm:size-16" : "size-7"}`}
        />
      )}
      {lg ? (
        <span className="min-w-0">
          <span className="block text-xs font-semibold tracking-wide text-ink-muted uppercase">
            {align === "left" ? "Home" : "Away"}
          </span>
          <span className="block font-display text-lg leading-tight font-extrabold uppercase sm:text-2xl">
            <span className="sm:hidden">{team.shortName}</span>
            <span className="hidden sm:inline">{team.name}</span>
          </span>
        </span>
      ) : (
        <span className="truncate font-display text-lg font-bold uppercase">
          {team.shortName}
        </span>
      )}
    </div>
  );
}

/**
 * Home on the left, away on the right: the header of the "one row per stat"
 * comparisons. `lg` (Team stats) has bigger crests and the full club name.
 */
export function SidesHeader({
  home,
  away,
  size = "md",
}: {
  home: TeamSummary;
  away: TeamSummary;
  size?: HeaderSize;
}) {
  return (
    <div
      className={`grid grid-cols-2 gap-4 border-b border-line ${size === "lg" ? "pb-4" : "pb-3"}`}
    >
      <Side team={home} align="left" size={size} />
      <Side team={away} align="right" size={size} />
    </div>
  );
}
