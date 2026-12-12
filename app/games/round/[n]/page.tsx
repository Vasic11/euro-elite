import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RoundView } from "@/components/games/RoundView";
import {
  isPreviewBuild,
  PREVIEW_SMALL_SAMPLE_SIZE,
  previewSample,
} from "@/lib/data/previewSample";
import { getCurrentRound, getRound, getRoundOptions } from "@/lib/data/rounds";

type Props = { params: Promise<{ n: string }> };

/**
 * Every round is built at build time (a preview build: the current round and
 * a small sample). `dynamicParams` stays on (the default): a round the league
 * adds later (play-in, playoffs) renders on its first visit instead of a 404
 * until the next deploy. The param is checked against the cached schedule,
 * so a made-up round is a 404 and reads nothing else.
 */
export async function generateStaticParams() {
  const rounds = (await getRoundOptions()).map((r) => String(r.round));
  if (!isPreviewBuild()) return rounds.map((n) => ({ n }));
  const current = (await getCurrentRound())?.round;
  return previewSample(
    rounds,
    current == null ? [] : [String(current)],
    PREVIEW_SMALL_SAMPLE_SIZE,
  ).map((n) => ({ n }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getRound((await params).n);
  return data
    ? {
        title: `${data.label} games`,
        description: `EuroLeague ${data.label.toLowerCase()}: results, box scores and game times.`,
      }
    : { title: "Round not found" };
}

export default async function RoundPage({ params }: Props) {
  const [data, current] = await Promise.all([
    getRound((await params).n),
    getCurrentRound(),
  ]);
  if (!data) notFound();
  return <RoundView data={data} currentRound={current?.round ?? null} />;
}
