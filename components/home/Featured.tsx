"use client";

import { useLiveScore, useLiveScores } from "@/components/games/useLiveScore";
import { useClock } from "@/components/ui/useClock";
import {
  type Featured as FeaturedPick,
  type FeaturedGame,
  type RoundSummary,
  pickFeatured,
} from "@/lib/stats/homeView";
import { hasLiveScore } from "@/lib/stats/liveView";

import { FeaturedCard, type FeaturedStar } from "./FeaturedCard";

/**
 * Picks the featured game with `pickFeatured` and draws it. The server sends
 * every game the rule could pick before the next render (the unplayed games
 * of the next rounds and the game of the last round); the server render and
 * hydration use the render's minute, then the browser's clock: "starts within
 * 24 h", tip-off and the 3 h live window change the card on time, without a
 * new render or a new cache read. With live data from /api/live
 * (`useLiveScore`) the card shows the live score, period and clock, and an
 * upcoming game the server already sees as live becomes the live card.
 * "+N more live" leaves out games the live data shows as ended or final.
 */
export function Featured({
  renderedAt,
  rounds,
  candidates,
  gameOfRound,
  star,
}: {
  renderedAt: number;
  rounds: RoundSummary[];
  candidates: FeaturedGame[];
  gameOfRound: FeaturedGame | null;
  star: FeaturedStar | null;
}) {
  const now = useClock(renderedAt);
  const all = useLiveScores();
  const finished = new Set(
    [...all.values()]
      .filter((s) => s.phase === "ended" || s.phase === "final")
      .map((s) => s.gameCode),
  );
  const picked = pickFeatured({ rounds, candidates, gameOfRound }, now, finished);
  const live = useLiveScore(picked && picked.kind !== "final" ? picked.game : null);
  const featured: FeaturedPick | null =
    picked?.kind === "upcoming" && hasLiveScore(live)
      ? { kind: "live", game: picked.game, moreLive: 0 }
      : picked;
  if (!featured) return null;
  return (
    <section aria-label="Featured game">
      <FeaturedCard
        featured={featured}
        now={now}
        live={featured.kind === "live" && hasLiveScore(live) ? live : null}
        star={featured.kind === "final" ? star : null}
      />
    </section>
  );
}
