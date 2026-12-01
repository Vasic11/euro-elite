import Image from "next/image";
import Link from "next/link";

import type { GameDetail, GameSide } from "@/lib/data/types";
import { clubColor } from "@/lib/euroleague/clubColors";
import { formatGameDate, ordinal } from "@/lib/euroleague/format";
import { type GameState, periodLabels } from "@/lib/stats/game";

/** Competition phases from the API, as people say them. */
const PHASES: Record<string, string> = {
  RS: "Regular season",
  PI: "Play-in",
  PO: "Playoffs",
  FF: "Final Four",
};

/**
 * Zaglavlje utakmice: traka u bojama oba kluba, grbovi, imena, mesto na tabeli
 * i veliki rezultat (ili datum, pre utakmice), pa poeni po četvrtinama i
 * osnovni podaci (datum, kolo, dvorana, gledaoci).
 */
export function GameHeader({
  game,
  state,
  ranks,
}: {
  game: GameDetail;
  state: GameState;
  ranks: Map<string, number>;
}) {
  const final = state === "final";
  const homeWon = final && game.home.score > game.away.score;
  const awayWon = final && game.away.score > game.home.score;
  const periods = Math.max(game.home.partials.length, game.away.partials.length);
  const phase = PHASES[game.phase] ?? game.phase;

  return (
    <section className="overflow-hidden rounded-lg bg-paper ring-1 ring-line">
      {/* Traka u bojama kluba: domaćin levo, gost desno */}
      <div aria-hidden className="flex h-2">
        <span
          className="flex-1"
          style={{ backgroundColor: clubColor(game.home.team.code) }}
        />
        <span
          className="flex-1"
          style={{ backgroundColor: clubColor(game.away.team.code) }}
        />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-6 pb-5 sm:gap-8 sm:px-10 sm:pt-10">
        <Club side={game.home} rank={ranks.get(game.home.team.code)} />

        {final ? (
          <div className="text-center">
            <h1 className="sr-only">
              {game.home.team.name} {game.home.score}, {game.away.team.name}{" "}
              {game.away.score}
            </h1>
            <p
              aria-hidden
              className="flex items-baseline gap-2 font-display text-6xl leading-none font-extrabold tabular-nums sm:gap-4 sm:text-8xl"
            >
              <span className={homeWon ? "text-ink" : "text-ink-faint"}>
                {game.home.score}
              </span>
              <span className="text-3xl text-line sm:text-5xl">–</span>
              <span className={awayWon ? "text-ink" : "text-ink-faint"}>
                {game.away.score}
              </span>
            </p>
            <p className="mt-2 font-display text-sm font-bold text-accent-ink uppercase sm:text-base">
              {periods === 5
                ? "Final after overtime"
                : periods > 5
                  ? `Final after ${periods - 4} overtimes`
                  : "Final"}
            </p>
          </div>
        ) : (
          <div className="text-center">
            <h1 className="sr-only">
              {game.home.team.name} vs {game.away.team.name}
            </h1>
            <p className="font-display text-3xl font-bold text-ink-faint sm:text-5xl">
              vs
            </p>
            <p className="mt-2 font-display text-base font-bold sm:text-lg">
              {formatGameDate(game.date)}
            </p>
          </div>
        )}

        <Club side={game.away} rank={ranks.get(game.away.team.code)} />
      </div>

      {final && periods > 0 && <Periods game={game} periods={periods} />}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line px-4 py-4 text-sm sm:flex sm:flex-wrap sm:justify-center sm:gap-x-12 sm:px-10">
        <Fact label="Date" value={formatGameDate(game.date)} />
        <Fact label={phase} value={`Round ${game.round}`} />
        {game.venue && <Fact label="Arena" value={game.venue} />}
        {final && game.audience != null && (
          <Fact label="Attendance" value={game.audience.toLocaleString("en-GB")} />
        )}
      </dl>
    </section>
  );
}

function Club({ side, rank }: { side: GameSide; rank?: number }) {
  const { team } = side;
  return (
    <Link
      href={`/teams/${team.code.toLowerCase()}`}
      className="group flex min-w-0 flex-col items-center gap-2 text-center"
    >
      {team.crestUrl && (
        <Image
          src={team.crestUrl}
          alt=""
          width={160}
          height={160}
          priority
          className="h-14 w-14 object-contain transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none sm:h-24 sm:w-24"
        />
      )}
      <span className="font-display text-lg leading-tight font-bold uppercase group-hover:text-accent-ink sm:text-2xl">
        <span className="hidden sm:inline">{team.name}</span>
        <span className="sm:hidden">{team.shortName}</span>
      </span>
      {rank != null && (
        <span className="text-xs text-ink-muted sm:text-sm">
          {ordinal(rank)} in the table
        </span>
      )}
    </Link>
  );
}

/** Points per quarter and overtime, then the total, as a small table. */
function Periods({ game, periods }: { game: GameDetail; periods: number }) {
  const labels = periodLabels(periods);
  const rows = [game.home, game.away];
  return (
    <div className="flex justify-center px-4 pb-6">
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0 text-sm tabular-nums">
          <caption className="sr-only">Points by period</caption>
          <thead className="font-display text-[13px] font-semibold text-ink-muted">
            <tr>
              <th scope="col" className="px-2 py-1 text-left">
                <span className="sr-only">Club</span>
              </th>
              {labels.map((l) => (
                <th key={l} scope="col" className="w-10 px-2 py-1 text-right">
                  {l}
                </th>
              ))}
              <th scope="col" className="w-12 px-2 py-1 text-right text-ink">
                <abbr title="Total" className="no-underline">
                  T
                </abbr>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((side) => (
              <tr key={side.team.code}>
                <th
                  scope="row"
                  className="border-t border-line py-1.5 pr-4 text-left font-semibold"
                >
                  {side.team.shortName}
                </th>
                {labels.map((l, i) => (
                  <td key={l} className="border-t border-line px-2 py-1.5 text-right">
                    {side.partials[i] ?? "—"}
                  </td>
                ))}
                <td className="border-t border-line px-2 py-1.5 text-right font-display text-base font-bold">
                  {side.score}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse sm:items-center">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="font-display text-base font-bold uppercase">{value}</dd>
    </div>
  );
}
