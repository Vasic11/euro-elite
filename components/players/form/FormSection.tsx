"use client";

import { useMemo, useState } from "react";

import { formatStat } from "@/lib/euroleague/format";
import type { GameLogEntry } from "@/lib/euroleague/types";
import {
  computeForm,
  DEFAULT_FORM_WINDOW,
  FORM_WINDOWS,
  type FormWindow,
  type Trend,
} from "@/lib/stats/form";
import type { RoundSlot } from "@/lib/stats/formRounds";

import { CountUp } from "@/components/ui/CountUp";
import { StatTile } from "@/components/ui/StatTile";

import { PirChart } from "./PirChart";

const TREND_UI: Record<Trend, { label: string; className: string }> = {
  up: { label: "In form", className: "text-win" },
  down: { label: "Cold", className: "text-loss" },
  steady: { label: "Steady", className: "text-ink-muted" },
};

/** Arrow beside the difference; steady has none (no dot standing in for one). */
function TrendArrow({ trend }: { trend: Trend }) {
  if (trend === "steady") return null;
  return (
    <svg
      viewBox="0 0 16 16"
      className={`h-6 w-6 shrink-0 self-center ${trend === "down" ? "rotate-180" : ""}`}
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
 * Forma igrača: prekidač 3/5/10, poređenje sa prosekom sezone,
 * grafikon po kolima i tabela poslednjih utakmica.
 */
export function FormSection({
  games,
  slots,
  seasonPir,
}: {
  games: GameLogEntry[];
  /** One per round: played, DNP or not with the club (`roundSlots`). */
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
  // Utakmice iz forme su istaknute na grafikonu.
  const formGameCodes = useMemo(
    () => new Set(games.slice(-window).map((g) => g.gameCode)),
    [games, window],
  );

  if (!form) return null;
  const trend = TREND_UI[form.trend];

  return (
    <section className="space-y-8 rounded-lg bg-paper p-6 ring-1 ring-line sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase">Current form</h2>
          <p className="text-sm text-ink-muted">
            PIR in his last games compared with his season average
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Number of games"
          className="flex rounded-md bg-canvas p-1"
        >
          {FORM_WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={w === window}
              onClick={() => setWindow(w)}
              className={`rounded px-3.5 py-1.5 font-display text-base font-semibold transition-colors ${
                w === window
                  ? "bg-paper text-ink shadow-sm"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Last {w}
            </button>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <StatTile
          label={`Average PIR, last ${form.games}`}
          count={{ value: form.formPir }}
          accent
        />
        <StatTile label="Season average PIR" count={{ value: seasonPir }} />
        <div className="flex flex-col-reverse border-t-2 border-line pt-2">
          <dt className="text-sm text-ink-muted">{trend.label} compared with season</dt>
          <dd
            className={`flex items-center gap-1.5 font-display text-5xl leading-none font-bold transition-colors ${trend.className}`}
          >
            <TrendArrow trend={form.trend} />
            <CountUp value={form.delta} signed />
          </dd>
        </div>
      </dl>

      <div>
        <PirChart slots={slots} formGameCodes={formGameCodes} seasonPir={seasonPir} />
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-muted">
          <span className="flex items-center gap-2">
            <span className="h-3 w-1.5 rounded-[1px] bg-accent" aria-hidden /> Last{" "}
            {window} games
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-1.5 rounded-[1px] bg-ink-faint/45" aria-hidden />{" "}
            Earlier games
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 border-t border-dashed border-ink/60" aria-hidden />{" "}
            Season average {formatStat(seasonPir)}
          </span>
          {slots.some((s) => s.kind === "dnp") && (
            <span>
              <span className="font-display font-semibold text-ink">DNP</span> did not
              play
            </span>
          )}
          {slots.some((s) => s.kind === "away") && (
            <span>
              <span className="font-display font-semibold text-ink">—</span> not with the
              club
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
