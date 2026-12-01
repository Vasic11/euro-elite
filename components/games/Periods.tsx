import type { GameDetail } from "@/lib/data/types";
import { periodLabels } from "@/lib/stats/game";

/**
 * Poeni po četvrtinama i produžecima, pa ukupno. Tim koji je dobio period je
 * podebljan, da se tok utakmice vidi na prvi pogled.
 */
export function Periods({ game }: { game: GameDetail }) {
  const periods = Math.max(game.home.partials.length, game.away.partials.length);
  if (periods === 0) return null;
  const labels = periodLabels(periods);
  const sides = [game.home, game.away];

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-base tabular-nums">
        <caption className="sr-only">Points by period</caption>
        <thead className="font-display text-sm font-semibold text-ink-muted">
          <tr>
            <th scope="col" className="py-2 text-left">
              <span className="sr-only">Club</span>
            </th>
            {labels.map((l) => (
              <th key={l} scope="col" className="w-12 px-2 py-2 text-right">
                {l}
              </th>
            ))}
            <th scope="col" className="w-14 py-2 pl-2 text-right text-ink">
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
                  className="border-t border-line py-2.5 pr-4 text-left font-display text-lg font-bold whitespace-nowrap uppercase"
                >
                  {side.team.shortName}
                </th>
                {labels.map((l, i) => {
                  const won = (side.partials[i] ?? 0) > (other.partials[i] ?? 0);
                  return (
                    <td
                      key={l}
                      className={`border-t border-line px-2 py-2.5 text-right ${
                        won ? "font-bold text-ink" : "text-ink-muted"
                      }`}
                    >
                      {side.partials[i] ?? "—"}
                    </td>
                  );
                })}
                <td className="border-t border-line py-2.5 pl-2 text-right font-display text-xl font-extrabold">
                  {side.score}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
