import Link from "next/link";
import type { CSSProperties } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { CrestWatermark } from "@/components/games/CrestWatermark";
import { FormMarks } from "@/components/standings/StandingsTable";
import {
  type ClubSurface,
  clubColor,
  clubSurface,
  mutedText,
} from "@/lib/euroleague/clubColors";
import { ordinal } from "@/lib/euroleague/format";
import {
  type Featured,
  type FeaturedSide,
  countdownLabel,
  featuredReason,
  meetingsLine,
  tipOff,
} from "@/lib/stats/homeView";
import { syncedScore } from "@/lib/stats/live";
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

/** A text color: a token class on our surfaces, an inline color on a club's. */
type Ink = { className?: string; style?: CSSProperties };

/**
 * Text colors of the card: on a club color the checked pair from
 * `clubSurface` (and `mutedText` for secondary lines), otherwise our tokens.
 */
function inksOf(surface: ClubSurface | null): { strong: Ink; muted: Ink } {
  if (!surface) {
    return { strong: { className: "text-ink" }, muted: { className: "text-ink-muted" } };
  }
  return {
    strong: { style: { color: surface.text } },
    muted: { style: { color: mutedText(surface) } },
  };
}

/**
 * The featured game in one of three states, all with the same rows of fixed
 * height (top line, the two clubs, a two-line footer), so swapping one for
 * another after hydration never moves the page.
 *
 * - upcoming: our card, a 4 px strip in the two club colors on top, both
 *   crests faint as watermarks; text in our colors, so contrast never depends
 *   on a club.
 * - final: on the winner's color when its text reaches 4.5:1 (`clubSurface`,
 *   as the MVP leader), the winner's crest as a watermark, winner strong and
 *   loser muted; otherwise our card with an orange edge.
 * - live: red.
 *
 * The whole card links to the game (stretched link); a link inside it sits
 * above that layer.
 */
export function FeaturedCard({
  featured,
  now,
  star,
}: {
  featured: Featured;
  now: number;
  /** Only for `final`. */
  star: FeaturedStar | null;
}) {
  const { kind, game } = featured;
  const { day, time } = tipOff(game.date);
  const round = roundLabel(game.round, game.phase);
  const score = game.played ? [game.homeScore, game.awayScore] : syncedScore(game);
  const homeWon = game.homeScore > game.awayScore;
  const winner = homeWon ? game.home : game.away;

  const surface = kind === "final" ? clubSurface(winner.team.code) : null;
  const ink = inksOf(surface);
  const reason = kind === "live" ? null : featuredReason(game);
  const label =
    kind === "upcoming"
      ? `${game.home.team.shortName} vs ${game.away.team.shortName}, ${day} ${time}`
      : `${game.home.team.shortName} ${game.homeScore}, ${game.away.team.shortName} ${game.awayScore}`;

  const frame =
    kind === "live"
      ? "bg-linear-to-br from-loss/12 via-paper to-paper ring-loss/70"
      : surface
        ? "ring-ink/10"
        : "bg-paper ring-line";

  // Final: winner strong, loser muted. Otherwise both strong.
  // On a color with no room to mute (Panathinaikos green) the weight still differs.
  const lost = (isHome: boolean) => kind === "final" && isHome !== homeWon;
  const sideInk = (isHome: boolean): Ink => (lost(isHome) ? ink.muted : ink.strong);

  return (
    <article
      style={surface ? { backgroundColor: surface.background } : undefined}
      className={`relative grid grid-rows-[1.5rem_auto_4rem] gap-4 overflow-hidden rounded-xl p-4 ring-1 transition-shadow hover:shadow-md sm:p-5 ${frame}`}
    >
      {kind === "upcoming" && (
        <>
          <CrestWatermark
            team={game.home.team}
            surface={null}
            faint="opacity-[0.12]"
            className="top-1/2 -left-14 size-52 -translate-y-1/2 sm:-left-8 sm:size-64"
          />
          <CrestWatermark
            team={game.away.team}
            surface={null}
            faint="opacity-[0.12]"
            className="top-1/2 -right-14 size-52 -translate-y-1/2 sm:-right-8 sm:size-64"
          />
          <span aria-hidden className="absolute inset-x-0 top-0 flex h-1">
            <span
              className="flex-1"
              style={{ backgroundColor: clubColor(game.home.team.code) }}
            />
            <span
              className="flex-1"
              style={{ backgroundColor: clubColor(game.away.team.code) }}
            />
          </span>
        </>
      )}
      {kind === "final" && (
        <CrestWatermark
          team={winner.team}
          surface={surface}
          className={`-top-6 size-48 sm:size-60 ${homeWon ? "-left-10" : "-right-10"}`}
        />
      )}
      {kind === "final" && !surface && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-accent" />
      )}

      <Link
        href={`/games/${game.gameCode}`}
        aria-label={`${label}: game details`}
        className="absolute inset-0 z-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
      />

      {/* Top line: what this card is and why, the state on the right */}
      <div className="relative flex min-w-0 items-center justify-between gap-3 text-sm">
        <p className="flex min-w-0 items-center gap-2">
          {kind === "live" ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-loss px-1.5 py-0.5 font-display text-xs leading-none font-bold tracking-wide text-white">
              <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />
              LIVE
            </span>
          ) : kind === "upcoming" ? (
            <span className="shrink-0 font-display font-bold text-accent-ink uppercase">
              Featured
            </span>
          ) : (
            <span
              className={`shrink-0 font-display font-bold uppercase ${ink.strong.className ?? ""}`}
              style={ink.strong.style}
            >
              Game of the round
            </span>
          )}
          {reason && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs leading-tight font-semibold whitespace-nowrap ring-1 ${
                surface ? "ring-current/40" : "text-ink ring-line"
              }`}
              style={ink.strong.style}
            >
              {reason}
            </span>
          )}
          <span
            className={`truncate max-sm:hidden ${ink.muted.className ?? ""}`}
            style={ink.muted.style}
          >
            {round}
          </span>
        </p>
        {kind === "upcoming" ? (
          <span className="shrink-0 font-display text-base font-bold text-accent-ink tabular-nums">
            {countdownLabel(game.date, now)}
          </span>
        ) : (
          <span
            className={`shrink-0 font-semibold ${ink.muted.className ?? ""}`}
            style={ink.muted.style}
          >
            {kind === "live" ? "In progress" : game.overtime ? "Final · OT" : "Final"}
          </span>
        )}
      </div>

      {/* The two clubs, the time or score between them */}
      <div className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-4">
        <Side
          side={game.home}
          ink={sideInk(true)}
          muted={ink.muted}
          plate={!!surface}
          lost={lost(true)}
        />
        <div className="min-w-18 text-center sm:min-w-32">
          {kind === "upcoming" ? (
            <>
              <p className="font-display text-3xl leading-none font-bold text-ink tabular-nums sm:text-4xl">
                {time}
              </p>
              <p className="mt-1.5 text-sm text-ink-muted">{day}</p>
            </>
          ) : (
            <>
              <p className="font-display text-3xl leading-none font-extrabold whitespace-nowrap tabular-nums sm:text-5xl">
                {score ? (
                  <>
                    <Inked
                      ink={sideInk(true)}
                      className={lost(true) ? "font-semibold" : ""}
                    >
                      {score[0]}
                    </Inked>
                    <Inked ink={ink.muted} className="mx-1">
                      –
                    </Inked>
                    <Inked
                      ink={sideInk(false)}
                      className={lost(false) ? "font-semibold" : ""}
                    >
                      {score[1]}
                    </Inked>
                  </>
                ) : (
                  <span className="text-ink-faint">vs</span>
                )}
              </p>
              <Inked ink={ink.muted} className="mt-1.5 block text-sm">
                {kind === "live" ? `Tip-off ${time}` : day}
              </Inked>
            </>
          )}
        </div>
        <Side
          side={game.away}
          ink={sideInk(false)}
          muted={ink.muted}
          plate={!!surface}
          lost={lost(false)}
        />
      </div>

      {/* Footer: two lines in every state */}
      <div
        className={`relative grid min-w-0 content-center gap-1.5 border-t pt-3 text-sm ${
          surface ? "border-current/25" : "border-line"
        }`}
        style={ink.strong.style}
      >
        {kind === "upcoming" && (
          <>
            <p className="truncate text-ink-muted">{meetingsLine(game)}</p>
            <div className="flex items-center justify-between gap-2">
              <FormMarks results={game.home.form} compact />
              <span className="text-xs font-semibold text-ink-muted uppercase">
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
                <Inked ink={ink.muted} className="shrink-0">
                  Best:
                </Inked>
                {star.href ? (
                  <Link
                    href={star.href}
                    className={`relative z-10 truncate font-semibold underline-offset-4 hover:underline ${
                      ink.strong.className ?? ""
                    }`}
                  >
                    {star.name}
                  </Link>
                ) : (
                  <span className="truncate font-semibold">{star.name}</span>
                )}
                <Inked ink={ink.muted} className="shrink-0">
                  ({star.team})
                </Inked>
              </p>
              <Inked ink={ink.muted} className="block truncate tabular-nums">
                <span className={`font-bold ${surface ? "" : "text-accent-ink"}`}>
                  {star.pir} PIR
                </span>
                {` · ${star.points} PTS · ${star.rebounds} REB · ${star.assists} AST`}
              </Inked>
            </>
          ) : (
            <Inked ink={ink.muted} className="block truncate">
              Best game of the round by table places
            </Inked>
          ))}
        {kind === "live" && (
          <>
            <p className="truncate text-ink-muted">
              {score ? "Score from the last update" : "Score after the next update"}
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

/** A span in one text color. */
function Inked({
  ink,
  className = "",
  children,
}: {
  ink: Ink;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`${ink.className ?? ""} ${className}`} style={ink.style}>
      {children}
    </span>
  );
}

function Side({
  side,
  ink,
  muted,
  plate,
  lost,
}: {
  side: FeaturedSide;
  ink: Ink;
  muted: Ink;
  /** On a club color: crest on a white disc, so a crest in the same color stays visible. */
  plate: boolean;
  /** The loser of a finished game: lighter weight as well as the muted color. */
  lost: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      {/* Same box in every state; only the disc's color changes */}
      <span
        className={`flex size-14 items-center justify-center rounded-full sm:size-18 ${
          plate ? "bg-white shadow-sm" : ""
        }`}
      >
        <ClubCrest
          team={side.team}
          className="size-11 sm:size-14"
          width={128}
          sizes="64px"
        />
      </span>
      {/* Two lines of room, so a long name wraps instead of being cut, and every
          state keeps the same height */}
      <div className="mt-1.5 flex h-10 w-full items-center justify-center">
        <Inked
          ink={ink}
          className={`line-clamp-2 font-display text-base leading-5 break-words ${lost ? "font-semibold" : "font-bold"} max-[359px]:text-[15px] sm:text-xl sm:leading-5`}
        >
          {side.team.shortName}
        </Inked>
      </div>
      <Inked ink={muted} className="mt-0.5 block text-xs whitespace-nowrap tabular-nums">
        {side.rank != null ? `${ordinal(side.rank)} · ${side.wins}–${side.losses}` : "–"}
      </Inked>
    </div>
  );
}
