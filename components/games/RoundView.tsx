import Link from "next/link";

import { getRoundOptions, type RoundData } from "@/lib/data/rounds";

import { GamesShell } from "./GamesShell";
import { MatchList } from "./MatchList";
import { PagerNav } from "./PagerNav";

/**
 * One round of the games index (by round): "‹ Round N ▾ ›", a short summary
 * and the games grouped by day. Used by /games (the current round) and
 * /games/round/[n]. Everything comes from the season entry the page already read.
 */
export async function RoundView({
  data,
  currentRound,
}: {
  data: RoundData;
  /** The round /games opens on, from `getCurrentRound()`. */
  currentRound: number | null;
}) {
  const rounds = await getRoundOptions();
  const index = rounds.findIndex((r) => r.round === data.round);
  const prev = rounds[index - 1]?.round;
  const next = rounds[index + 1]?.round;
  const played = data.games.filter((g) => g.played).length;
  const isCurrent = data.round === currentRound;

  return (
    <GamesShell
      view="round"
      heading={
        <h1 className="font-display text-4xl leading-none font-extrabold uppercase">
          Games
        </h1>
      }
    >
      <PagerNav
        label="Rounds"
        title={data.label}
        menuLabel="Rounds"
        items={rounds.map((r) => ({
          href: `/games/round/${r.round}`,
          label: `Round ${r.label}`,
          current: r.round === data.round,
          note: r.round === currentRound ? "current" : undefined,
        }))}
        prev={
          prev == null
            ? null
            : { href: `/games/round/${prev}`, label: `Previous round (${prev})` }
        }
        next={
          next == null
            ? null
            : { href: `/games/round/${next}`, label: `Next round (${next})` }
        }
      />

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
        {isCurrent && (
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent-ink">
            {played > 0 && played < data.games.length ? "In progress" : "Current round"}
          </span>
        )}
        <span>{summary(data.games.length, played)}</span>
        {!isCurrent && currentRound != null && (
          // min-h-11: a 44px tap target on phones, without a heavier look.
          <Link
            href="/games"
            className="inline-flex min-h-11 items-center rounded-md font-semibold text-accent-ink underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            Go to current round ({currentRound})
          </Link>
        )}
      </p>

      <MatchList games={data.games} groupByDay empty="No games in this round." />
    </GamesShell>
  );
}

/** "10 games · 4 played" */
function summary(total: number, played: number): string {
  if (total === 0) return "";
  const status =
    played === total
      ? "all played"
      : played === 0
        ? "none played yet"
        : `${played} played`;
  return `${total} games · ${status}`;
}
