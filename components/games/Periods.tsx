import type { GameSide } from "@/lib/data/types";
import { periodHeaders } from "@/lib/stats/gameView";

import { PeriodText } from "./PeriodText";

/**
 * Points by quarter (and overtime), then the total, under the score in the
 * game header. The side that won a period is bold, so the flow of the game
 * shows at a glance. Narrow fixed columns and club codes on a phone, so it
 * fits 320 px even with two overtimes. No hooks: the game header draws it
 * for a played game, `LivePeriods` for one in progress.
 */
type PeriodsSide = Pick<GameSide, "team" | "partials" | "score">;

export function Periods({ home, away }: { home: PeriodsSide; away: PeriodsSide }) {
  const periods = Math.max(home.partials.length, away.partials.length);
  if (periods === 0) return null;
  const labels = periodHeaders(periods);
  const sides = [home, away];

  return (
    <table className="mx-auto w-full max-w-md table-fixed border-separate border-spacing-0 text-sm tabular-nums sm:text-base">
      <caption className="sr-only">Points by period</caption>
      <colgroup>
        <col />
        {labels.map((l) => (
          <col key={l} className="w-9 sm:w-11" />
        ))}
        <col className="w-10 sm:w-12" />
      </colgroup>
      <thead className="font-display text-xs font-semibold text-ink-muted sm:text-sm">
        <tr>
          <th scope="col" className="py-1.5 text-left">
            <span className="sr-only">Club</span>
          </th>
          {labels.map((l) => (
            <th key={l} scope="col" className="px-1 py-1.5 text-right">
              <PeriodText text={l} />
            </th>
          ))}
          <th scope="col" className="py-1.5 pl-1 text-right text-ink">
            <abbr title="Total" className="no-underline">
              T
            </abbr>
          </th>
        </tr>
      </thead>
      <tbody>
        {sides.map((side, s) => {
          const other = sides[1 - s];
          return (
            <tr key={side.team.code}>
              <th
                scope="row"
                className="truncate border-t border-line py-1.5 pr-2 text-left font-display font-bold uppercase"
              >
                <span className="sm:hidden">{side.team.code}</span>
                <span className="hidden sm:inline">{side.team.shortName}</span>
              </th>
              {labels.map((l, i) => {
                const won = (side.partials[i] ?? 0) > (other.partials[i] ?? 0);
                return (
                  <td
                    key={l}
                    className={`border-t border-line px-1 py-1.5 text-right ${
                      won ? "font-bold text-ink" : "text-ink-muted"
                    }`}
                  >
                    {side.partials[i] ?? "—"}
                  </td>
                );
              })}
              <td className="border-t border-line py-1.5 pl-1 text-right font-display text-base font-extrabold sm:text-lg">
                {side.score}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
