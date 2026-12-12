import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MvpView } from "@/components/mvp/MvpView";
import {
  isPreviewBuild,
  PREVIEW_SMALL_SAMPLE_SIZE,
  previewSample,
} from "@/lib/data/previewSample";
import { MVP_MONTHS, findMvpMonth } from "@/lib/stats/mvpMonths";

type Props = { params: Promise<{ month: string }> };

/**
 * Every month of the map is built at build time, also those that have not
 * started ("Starts with round N"); a preview build makes only a sample, the
 * rest render on their first visit. They fill in after the sync revalidates
 * the "db" tag, with no new deploy. Only a key outside the map is a 404, and
 * it is checked before anything is read, so a made-up URL writes no cache entry.
 */
export function generateStaticParams() {
  const months = MVP_MONTHS.map((m) => m.key);
  return (
    isPreviewBuild() ? previewSample(months, [], PREVIEW_SMALL_SAMPLE_SIZE) : months
  ).map((month) => ({ month }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const month = findMvpMonth((await params).month);
  return month
    ? {
        title: `${month.label} MVP race`,
        description: `EuroLeague MVP of the Month race for ${month.label}, rounds ${month.firstRound}–${month.lastRound}.`,
      }
    : { title: "Month not found" };
}

export default async function MvpMonthPage({ params }: Props) {
  const month = findMvpMonth((await params).month);
  if (!month) notFound();
  return <MvpView month={month} />;
}
