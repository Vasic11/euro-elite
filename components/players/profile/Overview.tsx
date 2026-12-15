import Link from "next/link";
import type { ReactNode } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { GameTabLink } from "@/components/games/GameTabs";
import { PirChart } from "@/components/players/form/PirChart";
import { GameLogGroups } from "@/components/players/log/GameLog";
import { ClubName, gameLabel, ResultMark } from "@/components/players/log/GameLogTable";
import { VenueIcon } from "@/components/players/log/VenueIcon";
import { Rank } from "@/components/players/stats/StatsTab";
import { formatGameDate, formatStat } from "@/lib/euroleague/format";
import type { SeasonAverages } from "@/lib/euroleague/types";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { formatMinutes, type PlayerGameLine, type StatRow } from "@/lib/stats/boxScore";
import type { RoundSlot } from "@/lib/stats/formRounds";
import { type RankKey, type SeasonRanks, topRanks } from "@/lib/stats/playerView";

/** A titled card of the player page. */
export function ProfileCard({
  id,
  title,
  aside,
  className = "",
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id={id}
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

type SeasonNumber = {
  label: string;
  title: string;
  value: string;
  suffix?: string;
  rank?: RankKey;
};

const pctValue = (pct: number | null) => (pct == null ? "—" : pct.toFixed(1));

/**
 * The season's eight numbers per game with the league rank (top 30). From the
 * player's own games when they loaded; otherwise from the season averages,
 * which have no 2FG%.
 */
export function SeasonNumbers({
  row,
  averages,
  ranks,
}: {
  row: StatRow | null;
  averages: SeasonAverages;
  ranks: SeasonRanks;
}) {
  const numbers: SeasonNumber[] = row
    ? [
        {
          label: "PIR",
          title: "Performance index rating",
          value: row.values.pir.toFixed(1),
          rank: "pir",
        },
        {
          label: "PTS",
          title: "Points",
          value: row.values.points.toFixed(1),
          rank: "points",
        },
        {
          label: "REB",
          title: "Rebounds",
          value: row.values.rebounds.toFixed(1),
          rank: "rebounds",
        },
        {
          label: "AST",
          title: "Assists",
          value: row.values.assists.toFixed(1),
          rank: "assists",
        },
        {
          label: "MIN",
          title: "Minutes",
          value: formatMinutes(row.values.seconds),
          rank: "minutes",
        },
        {
          label: "2FG%",
          title: "Two-point percentage",
          value: pctValue(row.twoPct),
          suffix: "%",
          rank: "twoPct",
        },
        {
          label: "3FG%",
          title: "Three-point percentage",
          value: pctValue(row.threePct),
          suffix: "%",
          rank: "threePct",
        },
        {
          label: "FT%",
          title: "Free throw percentage",
          value: pctValue(row.ftPct),
          suffix: "%",
          rank: "ftPct",
        },
      ]
    : [
        {
          label: "PIR",
          title: "Performance index rating",
          value: formatStat(averages.pir),
          rank: "pir",
        },
        {
          label: "PTS",
          title: "Points",
          value: formatStat(averages.points),
          rank: "points",
        },
        {
          label: "REB",
          title: "Rebounds",
          value: formatStat(averages.rebounds),
          rank: "rebounds",
        },
        {
          label: "AST",
          title: "Assists",
          value: formatStat(averages.assists),
          rank: "assists",
        },
        {
          label: "MIN",
          title: "Minutes",
          value: formatMinutes(averages.minutes * 60),
          rank: "minutes",
        },
        {
          label: "3FG%",
          title: "Three-point percentage",
          value: formatStat(averages.threePointPct),
          suffix: "%",
          rank: "threePct",
        },
        {
          label: "FT%",
          title: "Free throw percentage",
          value: formatStat(averages.freeThrowPct),
          suffix: "%",
          rank: "ftPct",
        },
      ];
  const games = row?.games ?? averages.games;
  // Only the top 30 get a mark here; the Stats tab shows every place.
  const top = topRanks(ranks);

  return (
    <ProfileCard
      id="season-heading"
      title="Season"
      aside={
        <p className="text-sm text-ink-muted">
          Per game, {games} {games === 1 ? "game" : "games"}
        </p>
      }
    >
      <dl className="grid grid-cols-4 gap-x-3 gap-y-5 sm:gap-x-5">
        {numbers.map((n, i) => (
          <div
            key={n.label}
            className={`flex flex-col-reverse border-t-2 pt-2 ${i === 0 ? "border-accent" : "border-line"}`}
          >
            <dt className="mt-1 flex flex-wrap items-center text-xs text-ink-muted">
              <abbr title={n.title} className="no-underline">
                {n.label}
              </abbr>
              {n.rank && <Rank rank={top[n.rank]} />}
            </dt>
            <dd
              className={`font-display text-[1.75rem] leading-none font-bold tabular-nums sm:text-4xl ${
                i === 0 ? "text-accent-ink" : ""
              }`}
            >
              {n.value}
              {n.suffix && n.value !== "—" && (
                <span className="ml-0.5 text-base font-semibold text-ink-faint">
                  {n.suffix}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </ProfileCard>
  );
}

/** His last game: opponent, result and his line; the whole card opens the game. */
export function LastGame({ game: g }: { game: PlayerGameLine }) {
  const l = g.line;
  const stats: [string, string][] = [
    ["MIN", formatMinutes(l.seconds)],
    ["PTS", String(l.points)],
    ["FG", `${l.twoMade + l.threeMade}-${l.twoAttempted + l.threeAttempted}`],
    ["FT", `${l.ftMade}-${l.ftAttempted}`],
    ["REB", String(l.rebounds)],
    ["PIR", String(l.pir)],
  ];
  return (
    <section aria-labelledby="last-game-heading">
      <Link
        href={`/games/${g.gameCode}`}
        aria-label={`Last game. ${gameLabel(g)}`}
        className="group block space-y-4 rounded-lg bg-paper p-5 ring-1 ring-line transition-shadow hover:ring-accent sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id="last-game-heading"
            className="font-display text-2xl leading-none font-extrabold uppercase"
          >
            Last game
          </h2>
          <p className="text-sm text-ink-muted">
            Round {g.round} · {formatGameDate(g.date)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 font-semibold">
            <VenueIcon home={g.isHome} />
            <ClubCrest team={g.opponent} className="size-8 shrink-0" width={64} />
            <span className="flex min-w-0 font-display text-xl group-hover:text-accent-ink">
              <ClubName team={g.opponent} />
            </span>
          </p>
          <p className="shrink-0 font-display text-xl font-bold">
            <ResultMark game={g} />
          </p>
        </div>
        <dl className="grid grid-cols-6 gap-2 border-t border-line pt-3 text-center">
          {stats.map(([label, value]) => (
            <div
              key={label}
              className={`flex flex-col-reverse rounded py-1 ${label === "PIR" ? "bg-accent-soft" : ""}`}
            >
              <dt className="text-[11px] text-ink-muted">{label}</dt>
              <dd className="font-display text-lg leading-tight font-bold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Link>
    </section>
  );
}

/**
 * The current club's next scheduled game: opponent, venue, day and time
 * (Belgrade) and round; the whole card links to the game page.
 */
export function NextGame({
  game: g,
  teamCode,
  headingId = "next-game-heading",
}: {
  game: ScheduledGame;
  teamCode: string;
  /** Own id when the card is on the page twice (the club page: header and Overview). */
  headingId?: string;
}) {
  const home = g.home.code === teamCode;
  const opponent = home ? g.away : g.home;
  const when = formatGameDate(g.date);
  return (
    <section aria-labelledby={headingId}>
      <Link
        href={`/games/${g.gameCode}`}
        aria-label={`Next game. ${home ? "Home" : "Away"} against ${opponent.name}, round ${g.round}, ${when}`}
        className="group block space-y-3 rounded-lg bg-paper p-5 ring-1 ring-line transition-shadow hover:ring-accent sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id={headingId}
            className="font-display text-2xl leading-none font-extrabold uppercase"
          >
            Next game
          </h2>
          <p className="text-sm text-ink-muted">Round {g.round}</p>
        </div>
        <p className="flex min-w-0 items-center gap-2 font-semibold">
          <VenueIcon home={home} />
          <ClubCrest team={opponent} className="size-8 shrink-0" width={64} />
          <span className="flex min-w-0 font-display text-xl group-hover:text-accent-ink">
            <ClubName team={opponent} />
          </span>
        </p>
        <p className="text-sm font-semibold tabular-nums">{when}</p>
      </Link>
    </section>
  );
}

/** Two-pointers, threes and free throws: percentage, made-attempted and a bar. */
export function Shooting({ totals }: { totals: StatRow }) {
  const v = totals.values;
  const rows: [string, string, number, number, number | null][] = [
    ["2FG", "Two-pointers", v.twoMade, v.twoAttempted, totals.twoPct],
    ["3FG", "Three-pointers", v.threeMade, v.threeAttempted, totals.threePct],
    ["FT", "Free throws", v.ftMade, v.ftAttempted, totals.ftPct],
  ];
  return (
    <ProfileCard id="shooting-heading" title="Shooting">
      <dl className="space-y-4">
        {rows.map(([label, title, made, att, pct]) => (
          <div key={label}>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm">
                <abbr title={title} className="font-semibold no-underline">
                  {label}
                </abbr>{" "}
                <span className="text-ink-muted tabular-nums">
                  {made}-{att}
                </span>
              </dt>
              <dd className="font-display text-2xl leading-none font-bold tabular-nums">
                {pct == null ? "—" : pct.toFixed(1)}
                {pct != null && (
                  <span className="ml-0.5 text-sm font-semibold text-ink-faint">%</span>
                )}
              </dd>
            </div>
            <div
              aria-hidden
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas"
            >
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${pct ?? 0}%` }}
              />
            </div>
          </div>
        ))}
      </dl>
    </ProfileCard>
  );
}

/** The last five games, basic columns (MIN, PTS, REB, AST, PIR), and a link to the whole log. */
export function RecentGames({
  games,
  seasonLabel,
}: {
  /** Newest first. */
  games: PlayerGameLine[];
  seasonLabel: string;
}) {
  const recent = games.slice(0, 5);
  return (
    <ProfileCard
      id="recent-heading"
      title={`Last ${recent.length} ${recent.length === 1 ? "game" : "games"}`}
      aside={
        <GameTabLink
          tab="log"
          className="font-display text-base font-semibold text-accent-ink hover:underline"
        >
          Full game log →
        </GameTabLink>
      }
    >
      {/* Only the basic columns, at every width: no sideways scroll; every
          column is one click away in the game log. */}
      <GameLogGroups
        games={recent}
        view="basic"
        caption={`Last games, ${seasonLabel} season`}
        byMonth={false}
        average={false}
        headers={{ tr: "REB" }}
      />
    </ProfileCard>
  );
}

/** PIR round by round, with the season average. */
export function PirThroughSeason({
  slots,
  seasonPir,
}: {
  slots: RoundSlot[];
  seasonPir: number;
}) {
  return (
    <ProfileCard
      id="pir-heading"
      title="PIR through the season"
      aside={<p className="text-sm text-ink-muted">By round</p>}
    >
      <div>
        <PirChart slots={slots} seasonPir={seasonPir} />
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-muted">
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-accent" aria-hidden /> PIR in the
            game
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t border-dashed border-ink/60" aria-hidden />{" "}
            Season average {formatStat(seasonPir)}
          </span>
          {slots.some((s) => s.kind === "dnp") && (
            <span>
              <span className="font-display font-semibold text-ink">DNP</span> did not
              play
            </span>
          )}
          {slots.some((s) => s.kind === "away") && (
            <span>
              <span className="font-display font-semibold text-ink">—</span> not with the
              club
            </span>
          )}
        </p>
      </div>
    </ProfileCard>
  );
}
