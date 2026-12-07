"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type PointerEvent, useRef, useState } from "react";

import { SectionIcon } from "./icons";
import { SECTIONS, activeSection } from "./nav";

/** Pixels the finger must travel before a press becomes a drag. */
const DRAG_THRESHOLD = 6;
/** Duration of the settle transition (duration-[350ms] below). */
const SETTLE_MS = 350;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * The phone's tab bar (below `md`), fixed to the bottom above the home
 * indicator (safe-area inset). The layout pads the page by the same height.
 *
 * The pill behind the active item is ONE element, one column wide (20 %).
 * At rest it sits at `translateX(index × 100 %)` (a percentage of its own
 * width, so one column per step) and moves on a springy curve that overshoots
 * a little. Only `transform` changes: nothing is laid out again.
 *
 * Touch feedback: a press shrinks the pill (0.96). Dragging anywhere on the
 * bar lifts it (1.06) and centres it under the finger with no transition,
 * lighting up the tab under it; on release it settles on the nearest tab and
 * only then navigates. A plain tap stays an ordinary link click. With reduced
 * motion every change is instant.
 */
export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const active = activeSection(pathname);

  const bar = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; startX: number; dragging: boolean } | null>(null);
  const swallowClick = useRef(false);
  const [pressed, setPressed] = useState(false);
  /** While dragging: left edge of the pill in px and the tab under it. */
  const [drag, setDrag] = useState<{ x: number; index: number } | null>(null);
  /** Tab the pill settled on after a drag, until that navigation lands. */
  const [settled, setSettled] = useState<{ index: number; from: string } | null>(null);

  // Once the URL changes the pending target is the active tab anyway.
  const target = settled && settled.from === pathname ? settled.index : active;
  const dragging = drag != null;

  function geometry() {
    const rect = bar.current!.getBoundingClientRect();
    return { left: rect.left, width: rect.width, column: rect.width / SECTIONS.length };
  }

  /** Pill position that centres it under the finger, kept inside the bar. */
  function pillLeftAt(clientX: number) {
    const { left, width, column } = geometry();
    return clamp(clientX - left - column / 2, 0, width - column);
  }

  function indexAt(pillLeft: number) {
    return clamp(Math.round(pillLeft / geometry().column), 0, SECTIONS.length - 1);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    press.current = { id: e.pointerId, startX: e.clientX, dragging: false };
    setPressed(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.dragging) {
      if (Math.abs(e.clientX - p.startX) < DRAG_THRESHOLD) return;
      p.dragging = true;
      // From now on the bar gets the pointer, so releasing over a link is
      // not a click on that link (the click goes to the bar, if anywhere).
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const x = pillLeftAt(e.clientX);
    setDrag({ x, index: indexAt(x) });
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    setPressed(false);
    if (!p.dragging) return; // a tap: the link handles it

    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 0);
    const index = indexAt(pillLeftAt(e.clientX));
    setDrag(null);
    if (index === active) return; // springs back to the active tab

    setSettled({ index, from: pathname });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = () => router.push(SECTIONS[index].href);
    if (reduce) go();
    else setTimeout(go, SETTLE_MS);
  }

  function onPointerCancel() {
    press.current = null;
    setPressed(false);
    setDrag(null);
    setSettled(null);
  }

  const lit = drag ? drag.index : target;
  const scale = dragging ? 1.06 : pressed ? 0.96 : 1;
  const transform = drag
    ? `translateX(${drag.x}px) scale(${scale})`
    : `translateX(${(target ?? 0) * 100}%) scale(${scale})`;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper/95 pr-[max(0.25rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(0.25rem,env(safe-area-inset-left))] backdrop-blur-md md:hidden"
    >
      {/* No padding on the grid itself, so 20 % of it is exactly one column.
          touch-none: the browser must not scroll or zoom while a finger drags. */}
      <div
        ref={bar}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClickCapture={(e) => {
          if (swallowClick.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className="relative mx-auto grid h-16 max-w-md touch-none grid-cols-5 select-none [-webkit-touch-callout:none]"
      >
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/5 p-1.5 motion-reduce:transition-none ${
            dragging
              ? "transition-none"
              : "transition-transform duration-[350ms] ease-[cubic-bezier(.3,1.3,.5,1)]"
          } ${target == null && !dragging ? "opacity-0" : "opacity-100"}`}
          style={{ transform }}
        >
          <span className="block h-full w-full rounded-xl bg-accent-soft" />
        </span>

        {SECTIONS.map((section, i) => (
          <Link
            key={section.id}
            href={section.href}
            aria-current={active === i ? "page" : undefined}
            draggable={false}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors duration-150 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
              lit === i ? "text-ink" : "text-ink-muted"
            }`}
          >
            <SectionIcon id={section.id} className="h-6 w-6" />
            <span
              className={`text-[11px] leading-none ${lit === i ? "font-bold" : "font-medium"}`}
            >
              {section.label}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
