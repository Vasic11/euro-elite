"use client";

import { animate, useInView, type AnimationPlaybackControls } from "framer-motion";
import { useLayoutEffect, useRef } from "react";

import { formatCount, type CountFormat } from "@/lib/stats/countFormat";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const ENTER_SECONDS = 0.7;
const CHANGE_SECONDS = 0.3;

/** Changes the text node React rendered in place, so React keeps owning it. */
function writeText(el: HTMLElement | null, text: string) {
  const node = el?.firstChild;
  if (node) node.nodeValue = text;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A highlighted number that counts up once, the first time it scrolls into view.
 *
 * The HTML always holds the real value: once for screen readers and search
 * (`sr-only`), once for the eye (`aria-hidden`). Before hydration CSS hides only
 * the visual copy (`visibility`, so nothing moves), with a 1.5 s fuse in
 * `globals.css` that shows it anyway if JavaScript is slow or missing. If the
 * fuse already fired, the number stays as it is instead of jumping back to 0.
 * Frames are written straight into the text node React owns, so React state,
 * hydration and the final text never disagree.
 */
export function CountUp({ value, ...format }: { value: number } & CountFormat) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  /** What the eye sees right now (as a number), to tween from on a change. */
  const shown = useRef(value);
  /** "waiting": armed, counts on entering the view; "done": shows the real value. */
  const phase = useRef<"init" | "waiting" | "done">("init");
  const controls = useRef<AnimationPlaybackControls | null>(null);
  const text = formatCount(value, format);
  const { decimals, signed } = format;

  const paint = (v: number) => {
    shown.current = v;
    writeText(ref.current, formatCount(v, { decimals, signed }));
  };

  const run = (from: number, seconds: number) => {
    controls.current?.stop();
    paint(from);
    controls.current = animate(from, value, {
      duration: seconds,
      ease: EASE_OUT,
      onUpdate: paint,
      onComplete: () => paint(value),
    });
  };

  // Hydration: did the fuse already reveal the number? Then never count.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || phase.current !== "init") return;
    const hidden = getComputedStyle(el).visibility === "hidden";
    if (!hidden || reducedMotion()) {
      phase.current = "done";
      el.dataset.shown = "";
      return;
    }
    phase.current = "waiting";
    el.dataset.armed = ""; // stops the fuse; stays hidden until in view
  }, []);

  // First time in view: count from 0.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !inView || phase.current !== "waiting") return;
    phase.current = "done";
    run(0, ENTER_SECONDS);
    el.dataset.shown = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per entry
  }, [inView]);

  // Value changed (Last 3/5/10): React already wrote the new text; pour into it.
  useLayoutEffect(() => {
    if (phase.current !== "done" || shown.current === value) return;
    if (reducedMotion()) {
      controls.current?.stop();
      paint(value);
      return;
    }
    run(shown.current, CHANGE_SECONDS);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on a new value
  }, [value]);

  useLayoutEffect(() => () => controls.current?.stop(), []);

  return (
    <span className="tabular-nums">
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden data-countup="">
        {text}
      </span>
    </span>
  );
}
