import Link from "next/link";

import type { MonthRace } from "@/lib/data/mvp";
import { ordinal } from "@/lib/euroleague/format";
import { earlyNote, monthStatus } from "@/lib/stats/mvpMonths";

/** "November" over "Rounds 10–14, final", plus the early-month warning. */
export function MonthStatus({ race }: { race: MonthRace }) {
  const note = earlyNote(race.progress);
  return (
    <div>
      <p className="text-sm text-ink-muted">
        <span className="font-semibold text-ink">{race.month.label}</span>,{" "}
        {monthStatus(race.month, race.progress).replace(/^\w/, (c) => c.toLowerCase())}
      </p>
      {note && <p className="mt-1 text-sm text-accent-ink">{note}</p>}
    </div>
  );
}

/** Where the league's real MVP of the Month is in our index. */
export function WinnerNote({ race }: { race: MonthRace }) {
  const { winner } = race;
  if (!winner) return null;
  const name = winner.href ? (
    <Link
      href={winner.href}
      className="font-semibold text-ink underline-offset-4 hover:text-accent-ink hover:underline"
    >
      {winner.name}
    </Link>
  ) : (
    <span className="font-semibold text-ink">{winner.name}</span>
  );
  return (
    <p className="text-sm text-ink-muted">
      The league named {name} MVP of {race.month.label}:{" "}
      {winner.rank
        ? `${ordinal(winner.rank)} in our index.`
        : "below our minimum of games."}
    </p>
  );
}
