import Link from "next/link";

import { avatarSizes, PlayerAvatar } from "@/components/players/PlayerAvatar";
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
    // Narrower than the card on desktop, so names stay close to their values.
    // A size container: in a narrow column (Overview on desktop) the rows use
    // the compact phone layout, whatever the screen width.
    <div className="@container mx-auto max-w-3xl space-y-1">
      <ClubsHeader home={home} away={away} />
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-3 @lg:gap-4"
          >
            <Leader row={row} side="home" />
            <span className="w-10 text-center text-xs font-semibold tracking-wide text-ink-muted uppercase @lg:w-14">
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
      <span className="@lg:hidden">{last}</span>
      <span className="hidden @lg:inline">{leader.name}</span>
    </>
  );
  const nameClass = `order-2 max-w-full min-w-0 truncate text-sm font-semibold @lg:order-none @lg:flex-1 @lg:text-base ${
    leader.href
      ? "transition-colors group-hover:text-accent-ink group-hover:underline"
      : ""
  }`;
  const boxClass = `flex min-w-0 items-center gap-2 @lg:gap-3 ${right ? "flex-row-reverse text-right" : ""}`;

  const body = (
    <>
      <PlayerAvatar
        imageUrl={leader.imageUrl}
        name={leader.name}
        teamCode={leader.teamCode}
        // By the table's own width: 44 px narrow, 48 px wide (rows stay compact)
        sizeClass="size-11 @lg:size-12"
        // A container query: ask for the larger circle at every width
        sizes={avatarSizes(48)}
      />

      {/* Phone: value over the last name; wider: name, then value next to the middle */}
      <div
        className={`flex min-w-0 flex-1 flex-col @lg:flex-row @lg:items-center @lg:gap-3 ${
          right ? "items-end @lg:flex-row-reverse" : "items-start"
        }`}
      >
        <span className={nameClass}>{name}</span>
        <span
          className={`order-1 flex shrink-0 flex-col leading-none @lg:order-none ${right ? "items-end @lg:items-start" : "items-start @lg:items-end"}`}
        >
          <span
            className={`font-display text-xl font-extrabold tabular-nums @lg:text-2xl ${lead ? "text-ink" : "text-ink-faint"}`}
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
