"use client";

import type { ReactNode } from "react";

import type { TeamSummary } from "@/lib/euroleague/types";
import { hasLiveScore } from "@/lib/stats/liveView";

import { type GameTab, GameTabs } from "./GameTabs";
import { LiveBoxScore, type LiveRosterPlayer } from "./LiveBoxScore";
import { useLiveBox, useLiveScore } from "./useLiveScore";

/**
 * The tabs of an unplayed game (Preview, H2H). While the game is live and the
 * API has a box score, a "Box score" tab (#box) joins them after Preview. It
 * exists only in the browser: the static page never has it, and it is gone
 * once the sync stores the game (the page then renders the played layout).
 * This component also focuses the game in the live store, so the page polls
 * `/api/live/game/<code>` instead of `/api/live`.
 */
export function LiveGameTabs({
  tabs,
  label,
  back,
  gameCode,
  date,
  home,
  away,
  roster,
}: {
  tabs: GameTab[];
  label: string;
  back?: ReactNode;
  gameCode: number;
  date: string;
  home: TeamSummary;
  away: TeamSummary;
  roster: LiveRosterPlayer[];
}) {
  const game = { gameCode, date, played: false };
  const box = useLiveBox(game);
  const score = useLiveScore(game);
  const withBox =
    box && hasLiveScore(score)
      ? [
          tabs[0],
          {
            id: "box",
            label: "Box score",
            panel: (
              <LiveBoxScore
                home={home}
                away={away}
                players={box.players}
                roster={roster}
              />
            ),
          },
          ...tabs.slice(1),
        ]
      : tabs;
  return <GameTabs label={label} back={back} tabs={withBox} />;
}
