"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

import type { TeamSummary } from "@/lib/euroleague/types";
import { hasLiveScore, liveLabel } from "@/lib/stats/liveView";

import { ClubCrest } from "./ClubCrest";
import { LiveDot } from "./LiveDot";
import { PeriodText } from "./PeriodText";
import { useLive } from "./useLive";
import { useLiveScore } from "./useLiveScore";

/** Navbar (64) + this bar (44) + the gap above the tabs (24). */
const SHOW_BELOW_PX = 132;

type Side = { team: TeamSummary; score: number | null; won: boolean };

/**
 * On a phone, once the game header scrolls away, a thin bar under the navbar
 * keeps the score in sight: crest · score · crest · status. It is `fixed`, so
 * nothing on the page moves when it appears (no layout shift); the tabs stick
 * right under it (`GameTabs`). From `lg` the header has room and the bar is
 * never shown.
 */
export function StickyScoreBar({
  headerId,
  home: homeSide,
  away: awaySide,
  status,
  pending,
}: {
  /** Id of the header element whose bottom edge switches the bar on. */
  headerId: string;
  home: Side;
  away: Side;
  /** "Final", "Final OT", or the tip-off time. */
  status: string;
  /**
   * For a game not yet played: tip-off and the scores the last sync stored.
   * With live data (`useLiveScore`) the live score and the period and clock
   * ("Q2 06:42", "HT", "Final", like a played game); live by the browser's clock only, a red "LIVE"
   * and a synced score replaces "vs".
   */
  pending?: { gameCode: number; date: string; homeScore: number; awayScore: number };
}) {
  const [shown, setShown] = useState(false);
  const reduceMotion = useReducedMotion();
  const live = useLive({
    played: pending == null,
    date: pending?.date ?? "",
    ...pending,
  });
  const data = useLiveScore(pending ? { ...pending, played: false } : null);
  const label = hasLiveScore(data) ? liveLabel(data) : null;
  const liveScore = hasLiveScore(data) ? data.score : live?.score;
  // Once the live game ended, the winner is bold as after a played game.
  const done = label != null && !label.running && liveScore != null;
  const home = liveScore
    ? { ...homeSide, score: liveScore[0], won: done && liveScore[0] > liveScore[1] }
    : homeSide;
  const away = liveScore
    ? { ...awaySide, score: liveScore[1], won: done && liveScore[1] > liveScore[0] }
    : awaySide;

  useEffect(() => {
    const el = document.getElementById(headerId);
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setShown(!entry.isIntersecting && entry.boundingClientRect.top < SHOW_BELOW_PX),
      { rootMargin: `-${SHOW_BELOW_PX}px 0px 0px 0px` },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [headerId]);

  const score = (side: Side) =>
    side.score == null ? null : (
      <span className={side.won || !done ? "text-ink" : "text-ink-muted"}>
        {side.score}
      </span>
    );

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="score-bar"
          aria-hidden
          initial={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className="fixed inset-x-0 top-16 z-40 mt-[env(safe-area-inset-top)] border-b border-line bg-paper/95 backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto flex h-11 max-w-md items-center justify-center gap-3 px-4 font-display text-xl leading-none font-extrabold tabular-nums">
            <ClubCrest team={home.team} className="size-6" width={48} />
            <span className="w-8 text-right text-sm font-bold text-ink-muted">
              {home.team.code}
            </span>
            {home.score == null ? (
              <span className="text-base text-ink-muted">vs</span>
            ) : (
              <span className="whitespace-nowrap">
                {score(home)}
                <span className="px-1 text-ink-faint">–</span>
                {score(away)}
              </span>
            )}
            <span className="w-8 text-sm font-bold text-ink-muted">{away.team.code}</span>
            <ClubCrest team={away.team} className="size-6" width={48} />
            <span
              className={`ml-1 rounded bg-canvas px-1.5 py-1 text-xs font-bold whitespace-nowrap ${
                label?.running ? "text-loss" : "text-accent-ink"
              }`}
            >
              {label ? (
                label.running ? (
                  <PeriodText text={label.short} />
                ) : (
                  label.long.replace(" · ", " ")
                )
              ) : live ? (
                <LiveDot />
              ) : (
                status
              )}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
