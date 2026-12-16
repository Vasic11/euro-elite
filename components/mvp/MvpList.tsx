import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { avatarSizes, PlayerAvatar } from "@/components/players/PlayerAvatar";
import type { MvpEntry } from "@/lib/data/mvp";
import { formatStat, ordinal } from "@/lib/euroleague/format";

type Kind = "month" | "season";

/**
 * A ranked MVP list. Each row is ONE link to the player (photo, name and
 * numbers). The thin bar under the name is the index relative to #1: one
 * series, one color, one axis, and the value is always printed beside it.
 */
export function MvpList({
  entries,
  kind,
  limit,
  detailed = false,
  top: topIndex,
}: {
  entries: MvpEntry[];
  kind: Kind;
  limit: number;
  /** /mvp shows every number; the home cards only the key ones. */
  detailed?: boolean;
  /** Index of #1 when the list starts lower (the leader is in `MvpHero`). */
  top?: number;
}) {
  const shown = entries.slice(0, limit);
  const top = topIndex ?? shown[0]?.index ?? 1;

  return (
    <ol className="divide-y divide-line">
      {shown.map((entry) => (
        <li key={entry.personCode}>
          <Row entry={entry} kind={kind} top={top} detailed={detailed} />
        </li>
      ))}
    </ol>
  );
}

function Row({
  entry,
  kind,
  top,
  detailed,
}: {
  entry: MvpEntry;
  kind: Kind;
  top: number;
  detailed: boolean;
}) {
  const share = Math.max(0, Math.min(1, entry.index / top));
  const body = (
    <>
      <span
        className={`w-6 text-center font-display text-xl font-bold tabular-nums ${
          entry.rank === 1 ? "text-accent-ink" : "text-ink-faint"
        }`}
      >
        {entry.rank}
      </span>
      <PlayerAvatar
        imageUrl={entry.imageUrl}
        name={entry.name}
        teamCode={entry.team.code}
        sizeClass={detailed ? "size-11 sm:size-12" : undefined}
        sizes={detailed ? avatarSizes(44, 48) : undefined}
      />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-display text-lg leading-tight font-bold transition-colors group-hover:text-accent-ink sm:text-xl">
            {entry.name}
          </span>
          {entry.leagueWinner && (
            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-ink">
              League MVP
            </span>
          )}
        </span>
        <span
          className={`mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-ink-muted ${
            detailed ? "max-[359px]:gap-x-1" : ""
          }`}
        >
          {/* The club (and, detailed, its place) always on its own line, the
              numbers under it: otherwise a short club name pulls the first
              number up beside it and the rows break differently */}
          <span className="flex min-w-0 basis-full items-center gap-1.5">
            <ClubCrest team={entry.team} width={44} className="h-[18px] w-[18px]" />
            <span className="truncate">
              {entry.team.shortName}
              {detailed && kind === "season" && entry.teamRank && (
                <span> · {ordinal(entry.teamRank)} in table</span>
              )}
            </span>
          </span>
          {stats(entry, kind, detailed).map((s, i) => (
            <span
              key={s.label}
              // Under 360px only "PIR · PTS" on one line, not wrapped into 3-4 rows
              className={`whitespace-nowrap ${
                detailed ? (s.narrow ? "max-[359px]:hidden" : "max-[359px]:text-xs") : ""
              }`}
            >
              {detailed && i > 0 && !s.narrow && (
                <span aria-hidden className="mr-1 hidden max-[359px]:inline">
                  ·
                </span>
              )}
              <span className="font-semibold text-ink tabular-nums">{s.value}</span>{" "}
              {s.label}
            </span>
          ))}
        </span>
        <span
          aria-hidden
          className={`block h-1 rounded-full bg-canvas ${detailed ? "mt-1.5" : "mt-2"}`}
        >
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${(share * 100).toFixed(1)}%` }}
          />
        </span>
      </span>
      <span className="text-right">
        <span className="block font-display text-2xl leading-none font-extrabold tabular-nums sm:text-3xl">
          {entry.index.toFixed(1)}
        </span>
        <span className="text-xs text-ink-faint">index</span>
      </span>
    </>
  );

  const className = `flex items-center gap-3 sm:gap-4 ${detailed ? "py-2.5" : "py-3"}`;
  return entry.href ? (
    <Link
      href={entry.href}
      className={`group -mx-2 rounded-lg px-2 transition-colors outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent ${className}`}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/** `narrow`: hidden under 360px. */
type Stat = { value: string; label: string; narrow?: boolean };

function stats(entry: MvpEntry, kind: Kind, detailed: boolean): Stat[] {
  const pir = { value: formatStat(entry.avgPir), label: "PIR" };
  const points = { value: formatStat(entry.avgPoints), label: "PTS" };
  const games = {
    value: `${entry.games}/${entry.teamGames}`,
    label: "games",
    narrow: true,
  };
  if (kind === "month") {
    const record = {
      value: `${entry.teamWins}-${entry.teamGames - entry.teamWins}`,
      label: "team",
      narrow: detailed,
    };
    return detailed ? [pir, points, games, record] : [pir, record];
  }
  const rank = {
    value: entry.teamRank ? ordinal(entry.teamRank) : "—",
    label: "in table",
  };
  // Detailed: the place is on the club line
  return detailed ? [pir, points, games] : [pir, rank];
}
