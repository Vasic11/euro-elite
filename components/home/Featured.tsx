"use client";

import { useClock } from "@/components/ui/useClock";
import { type FeaturedGame, type RoundSummary, pickFeatured } from "@/lib/stats/homeView";

import { FeaturedCard, type FeaturedStar } from "./FeaturedCard";

/**
 * Picks the featured game with `pickFeatured` and draws it. The server sends
 * every game the rule could pick before the next render (the unplayed games
 * of the next rounds and the game of the last round); the server render and
 * hydration use the render's minute, then the browser's clock: "starts within
 * 24 h", tip-off and the 3 h live window change the card on time, without a
 * new render or a new cache read.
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
  const featured = pickFeatured({ rounds, candidates, gameOfRound }, now);
  if (!featured) return null;
  return (
    <section aria-label="Featured game">
      <FeaturedCard
        featured={featured}
        now={now}
        star={featured.kind === "final" ? star : null}
      />
    </section>
  );
}
