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
  type Trend,
} from "@/lib/stats/form";

const TREND_UI: Record<Trend, { label: string; className: string }> = {
  up: { label: "In form", className: "text-win" },
  down: { label: "Cold", className: "text-loss" },
  steady: { label: "Steady", className: "text-ink-muted" },
};

const WINDOWS = FORM_WINDOWS.map((w) => ({ value: String(w), label: `Last ${w}` }));

/** Arrow beside the difference; steady has none (no dot standing in for one). */
function TrendArrow({ trend }: { trend: Trend }) {
  if (trend === "steady") return null;
  return (
    <svg
      viewBox="0 0 16 16"
      className={`size-5 shrink-0 self-center ${trend === "down" ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path
        d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Forma igrača: prozor Last 3 / 5 / 10, prosek PIR u tim utakmicama prema
 * proseku sezone (In form / Cold / Steady, `computeForm`), i po stubić za
 * svaku od tih utakmica sa crtom proseka sezone. Stubić je link na utakmicu.
 */
export function FormSection({
  games,
  seasonPir,
}: {
  /** Games he played, by round (`gameLogFromGames`). */
  games: GameLogEntry[];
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
      className="space-y-5 rounded-lg bg-paper p-5 ring-1 ring-line sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="form-heading"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Form
        </h2>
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
          <dt className="text-xs text-ink-muted">{trend.label}</dt>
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
          <ol className="absolute inset-0 flex justify-around gap-1">
            {recent.map((g) => {
              const y = at(g.pir);
              return (
                <li key={g.gameCode} className="relative flex-1">
                  <Link
                    href={`/games/${g.gameCode}`}
                    aria-label={`Round ${g.round}, ${g.isHome ? "vs" : "at"} ${g.opponent.shortName}: PIR ${g.pir}. Open game`}
                    title={`R${g.round} ${g.isHome ? "vs" : "at"} ${g.opponent.shortName}: PIR ${g.pir}`}
                    className="group/bar absolute inset-0 rounded-sm hover:bg-canvas"
                  >
                    <span
                      aria-hidden
                      className={`absolute left-1/2 w-3 -translate-x-1/2 bg-accent transition-colors group-hover/bar:bg-accent-hover ${
                        g.pir >= 0 ? "rounded-t-[3px]" : "rounded-b-[3px]"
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
                        g.pir >= 0
                          ? { bottom: `calc(${100 - y}% + 2px)` }
                          : { top: `calc(${y}% + 2px)` }
                      }
                    >
                      {g.pir}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
        <ol
          aria-hidden
          className="mt-1.5 flex justify-around gap-1 border-t border-line pt-1.5"
        >
          {recent.map((g) => (
            <li
              key={g.gameCode}
              className="flex flex-1 flex-col items-center gap-0.5 text-[11px] leading-tight text-ink-muted"
            >
              <span className="flex items-center gap-0.5">
                <VenueIcon home={g.isHome} />
                <ClubCrest team={g.opponent} className="size-4" width={40} />
              </span>
              R{g.round}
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
