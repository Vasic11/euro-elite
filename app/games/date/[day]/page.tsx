import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GamesShell } from "@/components/games/GamesShell";
import { MatchList } from "@/components/games/MatchList";
import { PagerNav } from "@/components/games/PagerNav";
import {
  isPreviewBuild,
  PREVIEW_SMALL_SAMPLE_SIZE,
  previewSample,
} from "@/lib/data/previewSample";
import { getDay, getDefaultDay, getGameDays } from "@/lib/data/rounds";
import { formatDayLabel } from "@/lib/euroleague/format";

type Props = { params: Promise<{ day: string }> };

/**
 * Games of one Belgrade day (/games/date/2026-12-10). A path segment, not
 * `?date=`: a query would make the page dynamic (a season read per request),
 * this way it is static like the rounds and changes after a sync that changed
 * rows. Every game day is built (a preview build: the default day and a small
 * sample). `dynamicParams` stays on, so a game moved to a new day renders on
 * its first visit; the param is checked against the schedule, so any other
 * day is a 404 and reads nothing else.
 */
export async function generateStaticParams() {
  const days = await getGameDays();
  if (!isPreviewBuild()) return days.map((day) => ({ day }));
  const today = await getDefaultDay();
  return previewSample(days, today ? [today] : [], PREVIEW_SMALL_SAMPLE_SIZE).map(
    (day) => ({ day }),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getDay((await params).day);
  return data
    ? {
        title: `Games on ${formatDayLabel(data.day)}`,
        description: `EuroLeague games on ${formatDayLabel(data.day)}: results, box scores and game times.`,
      }
    : { title: "Day not found" };
}

export default async function DayPage({ params }: Props) {
  const data = await getDay((await params).day);
  if (!data) notFound();

  const days = await getGameDays();
  const index = days.indexOf(data.day);
  const prev = days[index - 1];
  const next = days[index + 1];
  const rounds = [...new Set(data.games.map((g) => g.round))];
  const played = data.games.filter((g) => g.played).length;

  return (
    <GamesShell
      view="date"
      heading={
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase">
          Games
        </h1>
      }
    >
      <PagerNav
        label="Game days"
        title={formatDayLabel(data.day)}
        menuLabel="Game days"
        items={days.map((d) => ({
          href: `/games/date/${d}`,
          label: formatDayLabel(d),
          current: d === data.day,
        }))}
        prev={
          prev
            ? {
                href: `/games/date/${prev}`,
                label: `Previous day (${formatDayLabel(prev)})`,
              }
            : null
        }
        next={
          next
            ? { href: `/games/date/${next}`, label: `Next day (${formatDayLabel(next)})` }
            : null
        }
      />

      <p className="text-sm text-ink-muted">
        {data.games.length} {data.games.length === 1 ? "game" : "games"} ·{" "}
        {rounds.map((r) => `Round ${r}`).join(", ")}
        {played > 0 && ` · ${played === data.games.length ? "all" : played} played`}
      </p>

      <MatchList games={data.games} />
    </GamesShell>
  );
}
