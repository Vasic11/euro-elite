import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RoundView } from "@/components/games/RoundView";
import { getCurrentRound, getRound, getRoundOptions } from "@/lib/data/rounds";

type Props = { params: Promise<{ n: string }> };

/**
 * Every round is built at build time. `dynamicParams` stays on (the default):
 * a round the league adds later (play-in, playoffs) renders on its first
 * visit instead of a 404 until the next deploy. The param is checked against
 * the cached schedule, so a made-up round is a 404 and reads nothing else.
 */
export async function generateStaticParams() {
  return (await getRoundOptions()).map((r) => ({ n: String(r.round) }));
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
  return <RoundView data={data} current={data.round === current?.round} />;
}
