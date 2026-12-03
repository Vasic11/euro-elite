import Link from "next/link";

import { PlayerImage } from "@/components/players/PlayerImage";
import { clubColor } from "@/lib/euroleague/clubColors";
import { splitName } from "@/lib/euroleague/format";
import type { TeamSummary } from "@/lib/euroleague/types";

import { ClubsHeader } from "./ClubsHeader";

/** One side's leader in one row, already formatted for display. */
export type LeaderEntry = {
  personCode: string;
  name: string;
  /** Profile link, or null for a player without a profile page. */
  href: string | null;
  imageUrl: string | null;
  /** Club of the side, for the photo's background. */
  teamCode: string;
  /** "12", "14.3" or "83.3%". */
  text: string;
  /** Made/attempted under a percentage ("5/6"), null otherwise. */
  detail: string | null;
};

export type LeaderTableRow = {
  key: string;
  label: string;
  home: LeaderEntry | null;
  away: LeaderEntry | null;
  /** Its value is black, the other grey; null (a tie) keeps both black. */
  better: "home" | "away" | null;
};

/**
 * Leaders of both clubs like euroleague.net: one row per stat, the home
 * leader on the left (photo, name, value), the stat in the middle, the away
 * leader mirrored on the right. Used by the game leaders of a played game and
 * the team leaders before one, so both look the same.
 */
export function LeaderTable({
  home,
  away,
  rows,
}: {
  home: TeamSummary;
  away: TeamSummary;
  rows: LeaderTableRow[];
}) {
  return (
    // Narrower than the card on desktop, so names stay close to their values
    <div className="mx-auto max-w-3xl space-y-1">
      <ClubsHeader home={home} away={away} />
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 sm:gap-4"
          >
            <Leader row={row} side="home" />
            <span className="w-10 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase sm:w-14">
              {row.label}
            </span>
            <Leader row={row} side="away" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Leader({ row, side }: { row: LeaderTableRow; side: "home" | "away" }) {
  const leader = row[side];
  const right = side === "away";
  if (!leader) {
    return (
      <span className={`text-ink-faint ${right ? "text-right" : ""}`} aria-label="None">
        —
      </span>
    );
  }

  const { last } = splitName(leader.name);
  const lead = row.better === side || row.better === null;
  const name = (
    <>
      <span className="sm:hidden">{last}</span>
      <span className="hidden sm:inline">{leader.name}</span>
    </>
  );
  const nameClass = `order-2 max-w-full min-w-0 truncate text-sm font-semibold sm:order-none sm:flex-1 sm:text-base ${
    leader.href
      ? "transition-colors group-hover:text-accent-ink group-hover:underline"
      : ""
  }`;
  const boxClass = `flex min-w-0 items-center gap-2 sm:gap-3 ${right ? "flex-row-reverse text-right" : ""}`;

  const body = (
    <>
      <PlayerAvatar leader={leader} />

      {/* Phone: value over the last name; wider: name, then value next to the middle */}
      <div
        className={`flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3 ${
          right ? "items-end sm:flex-row-reverse" : "items-start"
        }`}
      >
        <span className={nameClass}>{name}</span>
        <span
          className={`order-1 flex shrink-0 flex-col leading-none sm:order-none ${right ? "items-end sm:items-start" : "items-start sm:items-end"}`}
        >
          <span
            className={`font-display text-xl font-extrabold tabular-nums sm:text-2xl ${lead ? "text-ink" : "text-ink-faint"}`}
          >
            {leader.text}
          </span>
          {leader.detail && (
            <span className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {leader.detail}
            </span>
          )}
        </span>
      </div>
    </>
  );

  // Photo, name and value are ONE link to the profile (hover/focus on the whole block).
  return leader.href ? (
    <Link
      href={leader.href}
      className={`group -m-1.5 rounded-lg p-1.5 transition-colors hover:bg-canvas ${boxClass}`}
    >
      {body}
    </Link>
  ) : (
    <div className={boxClass}>{body}</div>
  );
}

/**
 * Round photo on the club color, 44 px on a phone and 64 px on desktop. The
 * headshots are 3:4 portraits down to the chest, so the photo is enlarged from
 * its top edge to fill the circle with the face instead of the jersey. Without
 * a photo, the silhouette from `PlayerImage` (not enlarged).
 */
function PlayerAvatar({ leader }: { leader: LeaderEntry }) {
  return (
    <span
      className="relative size-11 shrink-0 overflow-hidden rounded-full sm:size-16"
      style={{ backgroundColor: clubColor(leader.teamCode) }}
    >
      <PlayerImage
        src={leader.imageUrl}
        name={leader.name}
        decorative
        // The photo is drawn 1.5x the circle (66 / 96 px), so on a 2x screen
        // the srcset picks 192 px (`imageSizes`), never the 750 px original.
        sizes="(min-width: 640px) 96px, 66px"
        className={leader.imageUrl ? "origin-top scale-150" : ""}
      />
    </span>
  );
}
