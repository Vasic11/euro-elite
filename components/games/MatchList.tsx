import { formatDayLabel } from "@/lib/euroleague/format";
import type { ScheduledGame } from "@/lib/stats/aggregate";
import { groupByDay } from "@/lib/stats/gameDays";

import { MatchRow } from "./MatchRow";

/**
 * Games in ONE card, a thin line between rows. `groupByDay` adds a small
 * header per Belgrade day ("Thu 10 Dec") and the rows show only the time;
 * otherwise `showDate` puts the day in each row.
 */
export function MatchList({
  games,
  groupByDay: grouped = false,
  showDate = false,
  highlight,
  ranks,
  empty = "No games.",
}: {
  games: ScheduledGame[];
  groupByDay?: boolean;
  showDate?: boolean;
  highlight?: string;
  /** Place in the table by club code, shown after each name. */
  ranks?: Map<string, number>;
  empty?: string;
}) {
  if (games.length === 0) return <p className="text-ink-muted">{empty}</p>;

  const rows = (list: ScheduledGame[]) =>
    list.map((game) => (
      <li key={game.gameCode}>
        <MatchRow game={game} showDate={showDate} highlight={highlight} ranks={ranks} />
      </li>
    ));

  return (
    <div className="divide-y divide-line overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {grouped ? (
        groupByDay(games).map(({ day, games: dayGames }) => (
          <section key={day}>
            <h2 className="border-b border-line bg-canvas px-4 py-1.5 font-display text-sm font-semibold text-ink-muted">
              {formatDayLabel(day)}
            </h2>
            <ul className="divide-y divide-line">{rows(dayGames)}</ul>
          </section>
        ))
      ) : (
        <ul className="divide-y divide-line">{rows(games)}</ul>
      )}
    </div>
  );
}
