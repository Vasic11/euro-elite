import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import { FormMarks } from "@/components/standings/StandingsTable";
import { Skeleton } from "@/components/ui/Skeleton";
import { ordinal } from "@/lib/euroleague/format";
import {
  type Featured,
  type FeaturedSide,
  countdownLabel,
  featuredReason,
  meetingsLine,
  tipOff,
} from "@/lib/stats/homeView";
import { type LiveScore, featuredLiveLine, liveLabel } from "@/lib/stats/liveView";
import { roundLabel } from "@/lib/stats/rounds";

/** The best player of a finished featured game, trimmed for the browser. */
export type FeaturedStar = {
  name: string;
  href: string | null;
  team: string;
  pir: number;
  points: number;
  rebounds: number;
  assists: number;
};

const SURFACE: Record<Featured["kind"], string> = {
  upcoming: "bg-paper ring-line",
  live: "bg-linear-to-br from-loss/12 via-paper to-paper ring-loss/70",
  final: "bg-paper ring-line",
};

/**
 * The featured game in one of three states. Every state has the same rows of
 * fixed height (top line, the two clubs, a two-line footer), so swapping one
 * for another after hydration never moves the page. Upcoming and final carry
 * a 3 px orange line on top and a "why" chip (`featuredReason`); live is red.
 * With live data the line under the score is the game's state ("4th · 03:06",
 * "End 1st", "Halftime", "Final") and the top right stays empty, so the clock
 * is shown once. Without a score, live is a skeleton until the first answer
 * (`waiting`), then the tip-off time and a line that says why.
 * The whole card links to
 * the game (stretched link); a link inside it sits above that layer.
 */
export function FeaturedCard({
  featured,
  now,
  live = null,
  waiting = false,
  star,
}: {
  featured: Featured;
  now: number;
  /** Only for `live`: score, period and clock from /api/live. */
  live?: (LiveScore & { score: [number, number] }) | null;
  /** Only for `live` without data: the first answer has not come yet. */
  waiting?: boolean;
  /** Only for `final`. */
  star: FeaturedStar | null;
}) {
  const { kind } = featured;
  // A live score replaces the one the last sync stored.
  const game = live
    ? { ...featured.game, homeScore: live.score[0], awayScore: live.score[1] }
    : featured.game;
  const status = live ? liveLabel(live) : null;
  const stateLine = live ? featuredLiveLine(live) : null;
  // Live data says the game is over: no red "LIVE", the calm final surface.
  const finished = status != null && !status.running;
  const { day, time } = tipOff(game.date);
  const round = roundLabel(game.round, game.phase);
  const hasScore = game.played || live != null || game.homeScore + game.awayScore > 0;
  const reason = kind === "live" ? null : featuredReason(game);
  const label =
    kind === "upcoming" || !hasScore
      ? `${game.home.team.shortName} vs ${game.away.team.shortName}, ${day} ${time}`
      : `${game.home.team.shortName} ${game.homeScore}, ${game.away.team.shortName} ${game.awayScore}`;

  return (
    <article
      className={`relative grid grid-rows-[1.5rem_auto_4rem] gap-4 overflow-hidden rounded-xl p-4 ring-1 transition-shadow duration-150 hover:shadow-md motion-reduce:transition-none sm:p-5 ${SURFACE[finished ? "final" : kind]} ${
        // Upcoming / final: the 1 px edge turns orange on hover (Tailwind's
        // `hover:` only applies where the device can hover) and when the
        // card's link has keyboard focus. Live keeps its red edge.
        kind === "live" ? "" : "hover:ring-accent has-[>a:focus-visible]:ring-accent"
      }`}
    >
      {kind !== "live" && (
        <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />
      )}
      <Link
        href={`/games/${game.gameCode}`}
        aria-label={`${label}: game details`}
        className={`absolute inset-0 z-0 rounded-xl outline-none ${
          // The card's own edge shows keyboard focus (upcoming / final)
          kind === "live" ? "focus-visible:ring-2 focus-visible:ring-accent" : ""
        }`}
      />

      {/* Top line: what this card is, and the state on the right */}
      <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
        <p className="flex min-w-0 items-center gap-2">
          {finished ? (
            <span className="shrink-0 font-display font-bold text-ink-muted uppercase">
              Just finished
            </span>
          ) : kind === "live" ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-loss px-1.5 py-0.5 font-display text-xs leading-none font-bold tracking-wide text-white">
              <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />
              LIVE
            </span>
          ) : (
            <span
              className={`shrink-0 font-display font-bold uppercase ${
                kind === "upcoming" ? "text-accent-ink" : "text-ink-muted"
              }`}
            >
              {kind === "upcoming" ? "Featured" : "Game of the round"}
            </span>
          )}
          {reason && (
            <span className="shrink-0 rounded-full px-2 py-0.5 text-xs leading-tight font-semibold whitespace-nowrap text-ink ring-1 ring-line">
              {reason}
            </span>
          )}
          <span className="truncate text-ink-muted">{round}</span>
        </p>
        <span className="shrink-0 font-semibold text-ink-muted tabular-nums">
          {kind === "upcoming" && countdownLabel(game.date, now)}
          {kind === "final" && (game.overtime ? "Final · OT" : "Final")}
        </span>
      </div>

      {/* The two clubs, the time or score between them */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-4">
        <Side side={game.home} />
        <div className="min-w-18 text-center sm:min-w-32">
          {kind === "upcoming" ? (
            <>
              <p className="font-display text-3xl leading-none font-bold tabular-nums sm:text-4xl">
                {time}
              </p>
              <p className="mt-1.5 text-sm text-ink-muted">{day}</p>
            </>
          ) : (
            <>
              <p className="font-display text-3xl leading-none font-extrabold whitespace-nowrap tabular-nums sm:text-5xl">
                {hasScore ? (
                  <>
                    <Score value={game.homeScore} won={game.homeScore > game.awayScore} />
                    <span className="mx-1 text-ink-faint">–</span>
                    <Score value={game.awayScore} won={game.awayScore > game.homeScore} />
                  </>
                ) : (
                  // Live without a score: on its way, or the tip-off instead
                  <>{waiting ? <Skeleton className="h-[0.8em] w-[2.6em]" /> : time}</>
                )}
              </p>
              {stateLine ? (
                // Same 20 px line box as the text it replaces: nothing moves.
                <p
                  className={`mt-1.5 font-display text-base leading-5 font-bold whitespace-nowrap tabular-nums ${
                    stateLine.running ? "text-loss" : "text-accent-ink"
                  }`}
                >
                  {stateLine.text}
                </p>
              ) : waiting && !hasScore ? (
                <p className="mt-1.5 text-sm">
                  <Skeleton className="h-[0.8em] w-16 align-middle" />
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-ink-muted">
                  {kind === "live" && hasScore ? `Tip-off ${time}` : day}
                </p>
              )}
            </>
          )}
        </div>
        <Side side={game.away} />
      </div>

      {/* Footer: two lines in every state */}
      <div className="grid min-w-0 content-center gap-1.5 border-t border-line pt-3 text-sm">
        {kind === "upcoming" && (
          <>
            <p className="truncate text-ink-muted">{meetingsLine(game)}</p>
            <div className="flex items-center justify-between gap-2">
              <FormMarks results={game.home.form} compact />
              <span className="text-xs font-semibold text-ink-faint uppercase">
                Last 5
              </span>
              <FormMarks results={game.away.form} compact />
            </div>
          </>
        )}
        {kind === "final" &&
          (star ? (
            <>
              <p className="flex min-w-0 items-baseline gap-1.5">
                <span className="shrink-0 text-ink-muted">Best:</span>
                {star.href ? (
                  <Link
                    href={star.href}
                    className="relative z-10 truncate font-semibold underline-offset-4 hover:text-accent-ink hover:underline"
                  >
                    {star.name}
                  </Link>
                ) : (
                  <span className="truncate font-semibold">{star.name}</span>
                )}
                <span className="shrink-0 text-ink-muted">({star.team})</span>
              </p>
              <p className="truncate text-ink-muted tabular-nums">
                <span className="font-semibold text-accent-ink">{star.pir} PIR</span>
                {` · ${star.points} PTS · ${star.rebounds} REB · ${star.assists} AST`}
              </p>
            </>
          ) : (
            <p className="truncate text-ink-muted">
              Best game of the round by table places
            </p>
          ))}
        {kind === "live" && (
          <>
            <p className="truncate text-ink-muted">
              {live
                ? "Live score · updates every 30 s"
                : hasScore
                  ? "Score from the last update"
                  : waiting
                    ? "Loading the live score"
                    : "Live score unavailable right now"}
            </p>
            {featured.kind === "live" && featured.moreLive > 0 ? (
              <Link
                href="/games"
                className="relative z-10 w-fit font-semibold text-accent-ink underline-offset-4 hover:underline"
              >
                +{featured.moreLive} more live
              </Link>
            ) : (
              <p className="font-semibold text-accent-ink">Open the game center</p>
            )}
          </>
        )}
      </div>
    </article>
  );
}

function Side({ side }: { side: FeaturedSide }) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <ClubCrest team={side.team} className="size-12 sm:size-16" width={128} />
      {/* Two lines of room, so a long name wraps instead of being cut, and every
          state keeps the same height */}
      <div className="mt-2 flex h-10 w-full items-center justify-center">
        <p className="line-clamp-2 font-display text-base leading-5 font-bold break-words max-[359px]:text-[15px] sm:text-xl sm:leading-5">
          {side.team.shortName}
        </p>
      </div>
      <p className="mt-0.5 text-xs whitespace-nowrap text-ink-muted tabular-nums">
        {side.rank != null ? `${ordinal(side.rank)} · ${side.wins}–${side.losses}` : "–"}
      </p>
    </div>
  );
}

function Score({ value, won }: { value: number; won: boolean }) {
  return <span className={won ? "text-ink" : "text-ink-muted"}>{value}</span>;
}
