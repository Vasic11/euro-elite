import type { Metadata } from "next";

import { MvpView } from "@/components/mvp/MvpView";
import { getSeason } from "@/lib/data/season";
import { currentMvpMonth } from "@/lib/stats/mvpMonths";

export const metadata: Metadata = {
  title: "MVP race",
  description:
    "EuroLeague MVP of the Month and season MVP race: our index from PIR, games played and team results.",
};

/** The current month's race (the latest month with a played game). */
export default async function MvpPage() {
  return <MvpView month={currentMvpMonth((await getSeason()).schedule)} />;
}
