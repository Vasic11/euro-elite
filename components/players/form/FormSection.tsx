"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { ClubCrest } from "@/components/games/ClubCrest";
import { VenueIcon } from "@/components/players/log/VenueIcon";
import { CountUp } from "@/components/ui/CountUp";
import { Segmented } from "@/components/ui/Segmented";
import { formatStat } from "@/lib/euroleague/format";
import type { GameLogEntry } from "@/lib/euroleague/types";
import {
  computeForm,
  DEFAULT_FORM_WINDOW,
  FORM_WINDOWS,
  type FormWindow,
} from "@/lib/stats/form";
import { formColumns, type RoundSlot } from "@/lib/stats/formRounds";

import { TREND_UI, TrendArrow } from "./trend";

const WINDOWS = FORM_WINDOWS.map((w) => ({ value: String(w), label: `Last ${w}` }));

/**
 * Forma igrača: prozor Last 3 / 5 / 10, prosek PIR u tim utakmicama prema
 * proseku sezone (In form / Cold / Steady, `computeForm`), i po stubić za
 * svaku od tih utakmica sa crtom proseka sezone. Utakmica njegovog kluba koju
 * je propustio u tom prozoru je kolona "DNP". Ispod kolone su samo grb
 * protivnika i kolo; kuća/avion, ime i PIR su u tooltipu. Kolona je link na
 * utakmicu.
 */
export function FormSection({
  games,
  slots,
  seasonPir,
}: {
  /** Games he played, by round (`gameLogFromGames`). */
  games: GameLogEntry[];
  /** Every round of the season (`roundSlots`), for the DNP columns. */
  slots: RoundSlot[];
  seasonPir: number;
}) {
  const [window, setWindow] = useState<FormWindow>(DEFAULT_FORM_WINDOW);
  const form = useMemo(
    () =>
      computeForm(
        games.map((g) => g.pir),
        window,
        seasonPir,
      ),
    [games, window, seasonPir],
  );
  if (!form) return null;

  const columns = formColumns(slots, window);
  const recent = games.slice(-window);
  const trend = TREND_UI[form.trend];
  // The scale always holds 0 and the season average, so the line stays inside.
  const top = Math.max(1, seasonPir, ...recent.map((g) => g.pir));
  const bottom = Math.min(0, ...recent.map((g) => g.pir));
  const at = (v: number) => ((top - v) / (top - bottom)) * 100; // % from the top
  const zero = at(0);

  return (
    <section
      aria-labelledby="form-heading"
      className="relative space-y-5 overflow-hidden rounded-lg bg-paper p-5 ring-1 ring-line sm:p-6"
    >
      {/* Thin stripe in the trend's color; the badge beside the title says it in words. */}
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1 transition-colors ${trend.stripe}`}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2
            id="form-heading"
            className="font-display text-2xl leading-none font-extrabold uppercase"
          >
            Form
          </h2>
          {/* The widest label sits invisible in the same grid cell, so the badge
              is always as wide as "In form" and the switcher never moves. */}
          <span
            className={`inline-grid rounded-sm px-1.5 py-0.5 font-display text-sm leading-none font-bold uppercase transition-colors ${trend.badge}`}
          >
            <span
              aria-hidden
              className="invisible col-start-1 row-start-1 inline-flex items-center gap-1"
            >
              <TrendArrow trend="up" className="size-3.5" />
              {TREND_UI.up.label}
            </span>
            <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-1">
              <TrendArrow trend={form.trend} className="size-3.5" />
              {trend.label}
            </span>
          </span>
        </div>
        <Segmented
          label="Number of games"
          value={String(window)}
          options={WINDOWS}
          onChange={(v) => setWindow(Number(v) as FormWindow)}
        />
      </div>

      <dl className="grid grid-cols-3 gap-4">
        <div className="flex flex-col-reverse border-t-2 border-accent pt-2">
          <dt className="text-xs text-ink-muted">PIR, last {form.games}</dt>
          <dd className="font-display text-4xl leading-none font-bold text-accent-ink">
            <CountUp value={form.formPir} />
          </dd>
        </div>
        <div className="flex flex-col-reverse border-t-2 border-line pt-2">
          <dt className="text-xs text-ink-muted">Season PIR</dt>
          <dd className="font-display text-4xl leading-none font-bold">
            {formatStat(seasonPir)}
          </dd>
        </div>
        <div className="flex flex-col-reverse border-t-2 border-line pt-2">
          <dt className="text-xs text-ink-muted">vs season</dt>
          <dd
            className={`flex items-center gap-1 font-display text-4xl leading-none font-bold transition-colors ${trend.className}`}
          >
            <TrendArrow trend={form.trend} />
            <CountUp value={form.delta} signed />
          </dd>
        </div>
      </dl>

      <div>
        {/* Room for the numbers above the tallest bar and below a negative one. */}
        <div className={`relative mt-6 h-32 ${bottom < 0 ? "mb-6" : ""}`}>
          {/* Zero line and the season average (dashed). */}
          <span
            aria-hidden
            className="absolute inset-x-0 border-t border-ink-faint"
            style={{ top: `${zero}%` }}
          />
          <span
            aria-hidden
            className="absolute inset-x-0 z-10 border-t border-dashed border-ink/55"
            style={{ top: `${at(seasonPir)}%` }}
          />
          <ol className="absolute inset-0 flex justify-around gap-0.5 sm:gap-1">
            {columns.map((c, i) => {
              const played = c.kind === "played";
              const opponent = played ? c.game.opponent : c.opponent;
              const home = played ? c.game.isHome : c.isHome;
              const gameCode = played ? c.game.gameCode : c.gameCode;
              const y = played ? at(c.game.pir) : zero;
              const vs = `${home ? "vs" : "at"} ${opponent.shortName}`;
              // Kept inside the card: the edge columns align the tooltip to their side.
              const align =
                i === 0
                  ? "left-0"
                  : i === columns.length - 1
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2";
              return (
                <li key={c.round} className="relative flex-1">
                  <Link
                    href={`/games/${gameCode}`}
                    aria-label={`Round ${c.round}, ${vs}: ${played ? `PIR ${c.game.pir}` : "did not play"}. Open game`}
                    className="group/bar absolute inset-0 rounded-sm hover:bg-canvas"
                  >
                    {played ? (
                      <>
                        <span
                          aria-hidden
                          className={`absolute left-1/2 w-3 -translate-x-1/2 bg-accent transition-colors group-hover/bar:bg-accent-hover ${
                            c.game.pir >= 0 ? "rounded-t-[3px]" : "rounded-b-[3px]"
                          }`}
                          style={{
                            top: `${Math.min(y, zero)}%`,
                            height: `max(2px, ${Math.abs(zero - y)}%)`,
                          }}
                        />
                        <span
                          aria-hidden
                          className="absolute left-1/2 -translate-x-1/2 font-display text-sm font-semibold tabular-nums"
                          style={
                            c.game.pir >= 0
                              ? { bottom: `calc(${100 - y}% + 2px)` }
                              : { top: `calc(${y}% + 2px)` }
                          }
                        >
                          {c.game.pir}
                        </span>
                      </>
                    ) : (
                      <span
                        aria-hidden
                        className="absolute left-1/2 -translate-x-1/2 font-display text-[10px] font-semibold tracking-tight text-ink-faint sm:text-xs"
                        style={{ bottom: `calc(${100 - zero}% + 3px)` }}
                      >
                        DNP
                      </span>
                    )}
                    <span
                      aria-hidden
                      className={`pointer-events-none absolute bottom-[calc(100%+6px)] z-20 hidden w-max max-w-44 rounded-md bg-ink px-2.5 py-1.5 text-xs text-paper shadow-lg group-hover/bar:block group-focus-visible/bar:block ${align}`}
                    >
                      <span className="block text-[11px] text-paper/60">
                        Round {c.round}
                      </span>
                      <span className="flex items-center gap-1 font-semibold">
                        <VenueIcon home={home} className="text-paper/70!" />
                        {vs}
                      </span>
                      <span className="block text-paper/80 tabular-nums">
                        {played ? `PIR ${c.game.pir}` : "Did not play"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
        <ol
          aria-hidden
          className="mt-1.5 flex justify-around gap-0.5 border-t border-line pt-1.5 sm:gap-1"
        >
          {columns.map((c) => (
            <li
              key={c.round}
              className="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-[10px] leading-tight text-ink-muted sm:text-[11px]"
            >
              <ClubCrest
                team={c.kind === "played" ? c.game.opponent : c.opponent}
                className="size-4"
                width={40}
              />
              R{c.round}
              <VenueIcon
                home={c.kind === "played" ? c.game.isHome : c.isHome}
                className="[&_svg]:size-2.5"
              />
            </li>
          ))}
        </ol>
        <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
          <span className="w-4 border-t border-dashed border-ink/60" aria-hidden />
          Season average {formatStat(seasonPir)}
        </p>
      </div>
    </section>
  );
}
