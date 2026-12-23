"use client";

import { useLiveNow } from "@/components/games/useLiveScore";
import { useClock } from "@/components/ui/useClock";
import { type RoundSummary, seasonProgress } from "@/lib/stats/homeView";

/** Width of each phase on the bar: the regular season is most of the year. */
const SEGMENT_WIDTH: Record<string, string> = {
  RS: "58%",
  PI: "12%",
  PO: "16%",
  FF: "14%",
};

/**
 * Where the season is: "Round 17 of 38", games played in the round and the
 * next game day, over a bar split into regular season, play-in, playoffs and
 * Final Four. Each phase fills with its played games; the later ones stay
 * empty until the league schedules them. Text and fill follow the browser's
 * clock (`useClock`), so the round switches on time on a static page. While
 * games are on, "3 live now" (from the live scores the page already polls)
 * takes the place of the next game day.
 */
export function SeasonBar({
  renderedAt,
  rounds,
  upcoming,
}: {
  renderedAt: number;
  rounds: RoundSummary[];
  /** Tip-offs of games not yet played. */
  upcoming: string[];
}) {
  const now = useClock(renderedAt);
  const liveNow = useLiveNow();
  const { title, status, next, segments } = seasonProgress(rounds, upcoming, now);
  if (!title) return null;

  return (
    <section aria-label="Season progress" className="space-y-2.5">
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-display text-xl leading-tight font-bold uppercase">
          {title}
        </span>
        {/* Its own line on a phone: "next" and "live now" differ in length, and one
            fitting beside the title would move the page when they swap */}
        <span className="text-sm text-ink-muted max-sm:basis-full">
          {status}
          {liveNow > 0 ? (
            <>
              {" · "}
              <span className="font-semibold whitespace-nowrap text-loss">
                {liveNow} live now
              </span>
            </>
          ) : (
            next && (
              <>
                {" · "}
                next: <span className="font-semibold text-ink">{next}</span>
              </>
            )
          )}
        </span>
      </p>

      <div className="flex gap-1" aria-hidden>
        {segments.map((s) => (
          <div
            key={s.phase}
            className="min-w-0"
            style={{ width: SEGMENT_WIDTH[s.phase] }}
          >
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${(s.fill * 100).toFixed(1)}%` }}
              />
            </div>
            <p
              className={`mt-1 truncate text-[11px] leading-tight font-semibold sm:text-xs ${
                s.fill > 0 ? "text-ink-muted" : "text-ink-faint"
              }`}
            >
              <span className="sm:hidden">{s.short}</span>
              <span className="max-sm:hidden">{s.label}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="sr-only">
        {segments
          .map((s) => `${s.label}: ${Math.round(s.fill * 100)}% of games played`)
          .join(", ")}
      </p>
    </section>
  );
}
