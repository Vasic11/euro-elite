"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { slotGameCode, type RoundSlot } from "@/lib/stats/formRounds";

import { columnClick, gameHref } from "./columnClick";

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 28, left: 30 };
/** 2 px line, 8 px dots with a ring of the card color where they sit on the line. */
const DOT_R = 4;
/** Above this many rounds only every other round number fits under the axis. */
const ALL_LABELS_UP_TO = 18;
const MOBILE_ALL_LABELS_UP_TO = 10;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/**
 * The line fades in once (see `viewport`). Not `pathLength`: its dash
 * lengths are in user units, while the 2 px stroke is `non-scaling-stroke`,
 * so a drawn line would stop short of its last dots.
 *
 * The markup always starts "hidden", on the server and in the first browser
 * render alike (`useReducedMotion()` is null on the server, so deciding
 * `initial` from it breaks hydration). Reduced motion only zeroes the
 * transition, which runs after hydration: the chart appears at once.
 */
type Reveal = { i: number; reduce: boolean };
const draw: Variants = {
  hidden: { opacity: 0 },
  shown: ({ reduce }: Reveal) => ({
    opacity: 1,
    transition: reduce ? { duration: 0 } : { duration: 0.6, ease: EASE_OUT },
  }),
};
const pop: Variants = {
  hidden: { opacity: 0 },
  shown: ({ i, reduce }: Reveal) => ({
    opacity: 1,
    transition: reduce ? { duration: 0 } : { duration: 0.2, delay: 0.1 + i * 0.02 },
  }),
};

function niceStep(range: number) {
  const raw = range / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
}

function slotLabel(slot: RoundSlot) {
  if (slot.kind === "played")
    return `Round ${slot.round}: PIR ${slot.game.pir} vs ${slot.game.opponent.shortName}`;
  if (slot.kind === "dnp") return `Round ${slot.round}: did not play`;
  return `Round ${slot.round}: not with the club`;
}

/**
 * PIR po kolima: linija sa tačkom za svaku odigranu utakmicu (tačka je link na
 * utakmicu), prekinuta gde nije igrao; kolo bez njega u igri "DNP", a kolo kad
 * nije bio u klubu "—". Isprekidana crta je prosek sezone.
 */
export function PirChart({
  slots,
  seasonPir,
}: {
  slots: RoundSlot[];
  seasonPir: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  /** Touch: the tooltip stays open (with its "Open game" link) until a tap elsewhere. */
  const [pinned, setPinned] = useState(false);
  /** Pointer of the click in progress; null for keyboard (Enter). */
  const pointer = useRef<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    if (!pinned) return;
    const close = (e: PointerEvent) => {
      if (container.current?.contains(e.target as Node)) return;
      setPinned(false);
      setHovered(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pinned]);

  if (slots.length === 0) return null;

  // Skala: uvek uključuje 0, zaokružena na "lepe" brojeve (0, 10, 20...).
  const values = slots.flatMap((s) => (s.kind === "played" ? [s.game.pir] : []));
  const step = niceStep(
    Math.max(Math.max(...values, seasonPir, 0) - Math.min(...values, 0), 10),
  );
  const yMax = Math.ceil(Math.max(...values, seasonPir, 1) / step) * step;
  const yMin = Math.floor(Math.min(...values, 0) / step) * step;
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax + 1e-9; t += step) ticks.push(t);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = plotW / slots.length;
  const y = (v: number) => PAD.top + ((yMax - v) / (yMax - yMin)) * plotH;
  const x = (i: number) => PAD.left + i * band;
  const y0 = y(0);
  const showRound = (i: number) =>
    slots.length <= ALL_LABELS_UP_TO || i % 2 === 0 || i === slots.length - 1;
  // On a phone the chart is ~300 px wide: every other round past 10 rounds.
  const mobileHidden = (i: number) =>
    slots.length > MOBILE_ALL_LABELS_UP_TO && i % 2 === 1 && i !== slots.length - 1;

  // One path per run of played rounds: a DNP or a round away breaks the line.
  const runs: string[] = [];
  let run: string[] = [];
  slots.forEach((slot, i) => {
    if (slot.kind === "played") {
      run.push(`${x(i) + band / 2},${y(slot.game.pir)}`);
    } else if (run.length) {
      runs.push(run.join(" "));
      run = [];
    }
  });
  if (run.length) runs.push(run.join(" "));

  const active = hovered != null ? slots[hovered] : null;
  const activeCode = active ? slotGameCode(active) : null;
  const activeHref = activeCode != null ? gameHref(activeCode) : null;

  return (
    <div ref={container} className="relative">
      <motion.svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full font-display tabular-nums"
        role="group"
        aria-label="PIR by round"
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, amount: 0.4 }}
      >
        {ticks.map((t) => (
          <g key={t}>
            {t !== 0 && (
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--color-line)"
                strokeOpacity={0.7}
              />
            )}
            <text
              x={PAD.left - 8}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-ink-faint text-[12px] max-sm:text-[20px]"
            >
              {t}
            </text>
          </g>
        ))}

        {/* Hovered/focused column: a light band behind the dot (focus ring is the global :focus-visible). */}
        {hovered != null && (
          <rect
            x={x(hovered) + 1}
            y={PAD.top}
            width={band - 2}
            height={plotH}
            rx={2}
            fill="var(--color-canvas)"
          />
        )}

        {slots.map((slot, i) => {
          const cx = x(i) + band / 2;
          return (
            <g key={slot.round}>
              {slot.kind === "dnp" && (
                <text
                  x={cx}
                  y={y0 - 6}
                  textAnchor="middle"
                  className="fill-ink-faint text-[10px] font-semibold max-sm:text-[15px]"
                >
                  DNP
                </text>
              )}
              {slot.kind === "away" && (
                <text
                  x={cx}
                  y={y0 - 5}
                  textAnchor="middle"
                  className="fill-ink-faint/60 text-[12px] max-sm:text-[18px]"
                >
                  —
                </text>
              )}
              {showRound(i) && (
                <text
                  x={cx}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className={`text-[12px] max-sm:text-[20px] ${hovered === i ? "fill-ink font-semibold" : "fill-ink-faint"} ${mobileHidden(i) ? "max-sm:hidden" : ""}`}
                >
                  {slot.round}
                </text>
              )}
            </g>
          );
        })}

        {/* Zero line and season average, under the line. */}
        <line
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={y0}
          y2={y0}
          stroke="var(--color-ink-faint)"
        />
        <line
          x1={PAD.left}
          x2={WIDTH - PAD.right}
          y1={y(seasonPir)}
          y2={y(seasonPir)}
          stroke="var(--color-ink)"
          strokeDasharray="3 3"
          strokeOpacity={0.55}
        />

        {runs.map((points) => (
          <motion.polyline
            key={points}
            points={points}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            variants={draw}
            custom={{ i: 0, reduce } satisfies Reveal}
          />
        ))}
        {slots.map((slot, i) =>
          slot.kind === "played" ? (
            <motion.circle
              key={slot.round}
              cx={x(i) + band / 2}
              cy={y(slot.game.pir)}
              r={hovered === i ? DOT_R + 2 : DOT_R}
              fill={hovered === i ? "var(--color-accent)" : "var(--color-paper)"}
              stroke="var(--color-accent)"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              // The chart shrinks to half its size on a phone: bigger dots there.
              className="transition-[r,fill] duration-150 max-sm:[r:8px]"
              variants={pop}
              custom={{ i, reduce } satisfies Reveal}
            />
          ) : null,
        )}

        {/* Hit targets: the whole column, much bigger than the dot. Game columns are links. */}
        {slots.map((slot, i) => {
          const code = slotGameCode(slot);
          const href = code != null ? gameHref(code) : null;
          const target = (
            <rect
              x={x(i)}
              y={PAD.top}
              width={band}
              height={HEIGHT - PAD.top}
              fill="transparent"
            />
          );
          const handlers = {
            onPointerDown: (e: React.PointerEvent) => {
              pointer.current = e.pointerType;
            },
            onKeyDown: () => {
              pointer.current = null;
            },
            onPointerEnter: (e: React.PointerEvent) => {
              if (e.pointerType !== "mouse") return;
              setPinned(false);
              setHovered(i);
              if (href) router.prefetch(href);
            },
            onPointerLeave: (e: React.PointerEvent) => {
              if (e.pointerType === "mouse" && !pinned) setHovered(null);
            },
            onFocus: (e: React.FocusEvent<Element>) => {
              const visible = e.currentTarget.matches(":focus-visible");
              setHovered(i);
              if (visible && href) router.prefetch(href);
            },
            // A pinned (touch) tooltip stays open so its link can be tapped.
            onBlur: () => {
              if (!pinned) setHovered(null);
            },
            onClick: (e: React.MouseEvent) => {
              const action = columnClick({
                linked: href != null,
                pointerType: pointer.current,
                modified:
                  e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0,
              });
              pointer.current = null;
              if (action === "browser") return;
              e.preventDefault();
              if (action === "tooltip") {
                setPinned(true);
                setHovered(i);
                if (href) router.prefetch(href);
              } else if (action === "navigate" && href) {
                router.push(href);
              }
            },
          };
          return href ? (
            <a
              key={slot.round}
              href={href}
              aria-label={`${slotLabel(slot)}. Open game`}
              className="cursor-pointer"
              {...handlers}
            >
              {target}
            </a>
          ) : (
            <g key={slot.round} tabIndex={0} aria-label={slotLabel(slot)} {...handlers}>
              {target}
            </g>
          );
        })}
      </motion.svg>

      {active && hovered != null && (
        <div
          role="presentation"
          // Above the plot, never over the bars; kept inside the card at the edges.
          className={`absolute bottom-[calc(100%+4px)] ${pinned ? "pointer-events-auto" : "pointer-events-none"} z-10 w-44 -translate-x-1/2 rounded-md bg-ink px-3 py-2.5 text-xs text-paper shadow-lg`}
          style={{
            left: `${Math.min(82, Math.max(18, ((x(hovered) + band / 2) / WIDTH) * 100))}%`,
          }}
        >
          <div className="text-[11px] text-paper/60">Round {active.round}</div>
          {active.kind === "played" ? (
            <>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-2xl leading-none font-bold tabular-nums">
                  {active.game.pir}
                </span>
                <span className="text-paper/60">PIR</span>
              </div>
              <div className="mt-1.5 font-semibold">
                {active.game.isHome ? "vs" : "at"} {active.game.opponent.shortName}{" "}
                <span className="font-normal text-paper/70">
                  {active.game.won ? "W" : "L"} {active.game.teamScore}–
                  {active.game.opponentScore}
                </span>
              </div>
              <div className="text-paper/70 tabular-nums">
                {active.game.points} pts · {active.game.rebounds} reb ·{" "}
                {active.game.assists} ast
              </div>
            </>
          ) : active.kind === "dnp" ? (
            <div className="mt-1 font-semibold">Did not play</div>
          ) : (
            <div className="mt-1 font-semibold">Not with the club</div>
          )}
          {pinned && activeHref && (
            <Link
              href={activeHref}
              prefetch={false}
              className="mt-2 flex h-9 items-center justify-center rounded bg-paper/10 font-semibold text-paper hover:bg-paper/20"
            >
              Open game →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
