import Link from "next/link";

import { ClubCrest } from "@/components/games/ClubCrest";
import type { GameDetail, GameSide } from "@/lib/data/types";
import { clubColor } from "@/lib/euroleague/clubColors";
import {
  dayKey,
  formatDayLabel,
  formatGameDate,
  formatTime,
  ordinal,
} from "@/lib/euroleague/format";
import type { GameState } from "@/lib/stats/game";
import { formatRecord, type StandingRow } from "@/lib/stats/standings";

import { LiveCenter } from "./LiveCenter";
import { LivePeriods } from "./LivePeriods";
import { Periods } from "./Periods";
import { RelativeDay } from "./RelativeDay";

/** Competition phases from the API, as people say them. */
const PHASES: Record<string, string> = {
  RS: "Regular season",
  PI: "Play-in",
  PO: "Playoffs",
  FF: "Final Four",
};

/** Id of the header, watched by `StickyScoreBar`. */
export const GAME_HEADER_ID = "game-header";

/** "FINAL", "FINAL · OT", "FINAL · 2OT" from the number of periods. */
export function finalLabel(periods: number): {
  long: string;
  short: string;
  sticky: string;
} {
  if (periods <= 4) return { long: "Final", short: "FT", sticky: "Final" };
  const ot = periods - 4;
  const tag = ot === 1 ? "OT" : `${ot}OT`;
  return { long: `Final · ${tag}`, short: tag, sticky: `Final ${tag}` };
}

/**
 * Zaglavlje utakmice: traka u bojama oba kluba, "EuroLeague · Round N" (link
 * na kolo), grb i ime oba kluba sa mestom i skorom na tabeli ("4th · 11-5"),
 * a u sredini rezultat (uvek u jednom redu) ili, pre utakmice, vreme, dan i
 * "in N days"; dok je utakmica uživo, rezultat, četvrtina i sat iz /api/live
 * (`LiveCenter`, `LivePeriods`), a do prvog odgovora skeleton ili skor iz
 * poslednjeg synca. Ispod rezultata poeni po četvrtinama. Dvorana, gledaoci i
 * sudije su u Overview tabu (`MatchInfo`).
 */
export function GameHeader({
  game,
  state,
  standings,
}: {
  game: GameDetail;
  state: GameState;
  /** Table rows of the two clubs, by code. */
  standings: Map<string, { rank: number; row: StandingRow }>;
}) {
  const final = state === "final";
  const homeWon = final && game.home.score > game.away.score;
  const awayWon = final && game.away.score > game.home.score;
  const periods = Math.max(game.home.partials.length, game.away.partials.length);
  const phase = PHASES[game.phase] ?? game.phase;

  return (
    <section
      id={GAME_HEADER_ID}
      className="overflow-hidden rounded-lg bg-paper ring-1 ring-line"
    >
      {/* Traka u bojama kluba: domaćin levo, gost desno */}
      <div aria-hidden className="flex h-1.5">
        <span
          className="flex-1"
          style={{ backgroundColor: clubColor(game.home.team.code) }}
        />
        <span
          className="flex-1"
          style={{ backgroundColor: clubColor(game.away.team.code) }}
        />
      </div>

      <div className="space-y-5 px-3 pt-4 pb-5 sm:px-8 sm:pt-6 sm:pb-6">
        <p className="text-center text-xs font-semibold tracking-wide text-ink-muted uppercase">
          <Link
            href={`/games/round/${game.round}`}
            className="rounded underline-offset-4 hover:text-accent-ink hover:underline"
          >
            EuroLeague · {phase} · Round {game.round}
          </Link>
        </p>

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
          <Club side={game.home} standing={standings.get(game.home.team.code)} />

          {final ? (
            <div className="text-center whitespace-nowrap">
              <h1 className="sr-only">
                {game.home.team.name} {game.home.score}, {game.away.team.name}{" "}
                {game.away.score}
              </h1>
              <p
                aria-hidden
                className="font-display text-[2.75rem] leading-none font-extrabold tabular-nums sm:text-7xl"
              >
                <span className={homeWon ? "text-ink" : "text-ink-muted"}>
                  {game.home.score}
                </span>
                <span className="px-1.5 text-ink-faint sm:px-3">–</span>
                <span className={awayWon ? "text-ink" : "text-ink-muted"}>
                  {game.away.score}
                </span>
              </p>
              <p className="mt-2 font-display text-sm font-bold tracking-wide text-accent-ink uppercase sm:text-base">
                {finalLabel(periods).long}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                {formatGameDate(game.date)}
              </p>
            </div>
          ) : (
            <div>
              <h1 className="sr-only">
                {game.home.team.name} vs {game.away.team.name}
              </h1>
              {/* Live by the browser's clock: score, skeleton or the synced score */}
              <LiveCenter
                gameCode={game.gameCode}
                date={game.date}
                homeScore={game.home.score}
                awayScore={game.away.score}
              >
                <div className="text-center whitespace-nowrap">
                  <p className="font-display text-4xl leading-none font-extrabold tabular-nums sm:text-6xl">
                    {formatTime(game.date)}
                  </p>
                  <p className="mt-2 font-display text-sm font-bold uppercase sm:text-base">
                    {formatDayLabel(dayKey(game.date))}
                  </p>
                  {/* One line kept free, so "in N days" appearing moves nothing */}
                  <p className="min-h-5 text-sm font-semibold text-accent-ink">
                    <RelativeDay iso={game.date} />
                  </p>
                </div>
              </LiveCenter>
            </div>
          )}

          <Club side={game.away} standing={standings.get(game.away.team.code)} />
        </div>

        {final ? (
          <Periods home={game.home} away={game.away} />
        ) : (
          <LivePeriods
            gameCode={game.gameCode}
            date={game.date}
            home={game.home.team}
            away={game.away.team}
          />
        )}
      </div>
    </section>
  );
}

function Club({
  side,
  standing,
}: {
  side: GameSide;
  standing?: { rank: number; row: StandingRow };
}) {
  const { team } = side;
  return (
    <Link
      href={`/teams/${team.code.toLowerCase()}`}
      className="group flex min-w-0 flex-col items-center gap-1.5 rounded-lg text-center"
    >
      <ClubCrest
        team={team}
        width={160}
        priority
        className="size-12 transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none sm:size-20"
      />
      {/* Short name below lg, full name from lg, as in the standings table */}
      <span className="line-clamp-2 font-display text-[15px] leading-tight font-bold break-words uppercase group-hover:text-accent-ink sm:text-xl lg:text-2xl">
        {team.shortName}
      </span>
      {standing && (
        <span className="text-xs text-ink-muted tabular-nums sm:text-sm">
          {ordinal(standing.rank)} · {formatRecord(standing.row)}
        </span>
      )}
    </Link>
  );
}
