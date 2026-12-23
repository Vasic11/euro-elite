"use client";

import {
  useLiveAnswer,
  useLiveScore,
  useLiveScores,
} from "@/components/games/useLiveScore";
import { useClock } from "@/components/ui/useClock";
import {
  type Featured as FeaturedPick,
  type FeaturedGame,
  type RoundSummary,
  pickFeatured,
} from "@/lib/stats/homeView";
import { hasLiveScore, liveAvailability } from "@/lib/stats/liveView";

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
 * Until the first answer a live card is a skeleton, and a game the API has not
 * started yet stays the upcoming card (`liveAvailability`).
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
  const answer = useLiveAnswer(picked?.game.gameCode ?? null);
  if (!picked) return null;
  const state = liveAvailability(live, answer, now - Date.parse(picked.game.date));
  let featured: FeaturedPick = picked;
  if (picked.kind === "upcoming" && state === "score") {
    featured = { kind: "live", game: picked.game, moreLive: 0 };
  } else if (picked.kind === "live" && state === "starting") {
    featured = { kind: "upcoming", game: picked.game };
  }
  return (
    <section aria-label="Featured game">
      <FeaturedCard
        featured={featured}
        now={now}
        live={featured.kind === "live" && hasLiveScore(live) ? live : null}
        waiting={state === "loading"}
        star={featured.kind === "final" ? star : null}
      />
    </section>
  );
}
