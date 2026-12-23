"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import { SectionIcon } from "./icons";
import { SECTIONS, activeSection, sitePath } from "./nav";
import { useNotFoundPage } from "./notFoundPage";

/** Horizontal travel (px) before a press becomes a drag; less is a tap. */
const DRAG_THRESHOLD = 8;
/** After a drag, the click the browser may still send is ignored this long. */
const SWALLOW_CLICK_MS = 400;
/** A target that never became the URL (failed navigation) is dropped after this. */
const OPTIMISTIC_TIMEOUT_MS = 5000;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

type Press = { id: number; startX: number; startY: number; dragging: boolean };

/**
 * The phone's tab bar (below `md`), fixed to the bottom above the home
 * indicator (safe-area inset). The layout pads the page by the same height.
 *
 * The pill is ONE element, one column wide (20 %). Two layers, each with
 * its own transition: the outer one only moves (`translateX(index × 100 %)`,
 * a springy curve), the inner one only scales (a short press, a lift while
 * dragging). Only `transform` changes: nothing is laid out again.
 *
 * - Tap: an ordinary link click. The pill moves to the tapped tab at once
 *   (optimistic index); the URL catches up when the page arrives.
 * - Drag (more than 8 px sideways): the pill lifts and follows the finger,
 *   lighting the tab under it; on release it settles on the nearest tab and
 *   the bar navigates with `router.push`. The click that may follow is
 *   swallowed, so a drag never navigates twice.
 * - Release, cancel, lost capture and a new URL all reset the gesture.
 */
export function BottomNav() {
  const pathname = sitePath(usePathname());
  const router = useRouter();
  const active = activeSection(pathname, useNotFoundPage());

  const bar = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const swallowUntil = useRef(0);
  const [pressed, setPressed] = useState(false);
  /** While dragging: left edge of the pill in px and the tab under it. */
  const [drag, setDrag] = useState<{ x: number; index: number } | null>(null);
  /** Tab chosen by a tap or a drag, until its URL arrives. */
  const [optimistic, setOptimistic] = useState<{ index: number; from: string } | null>(
    null,
  );

  // A new URL ends any gesture state (adjusted during render, no effect).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOptimistic(null);
    setDrag(null);
    setPressed(false);
  }

  // If the URL never changes (navigation failed) or the user goes back
  // before it lands, the pill follows the URL again.
  useEffect(() => {
    if (!optimistic) return;
    const drop = () => setOptimistic(null);
    const timer = setTimeout(drop, OPTIMISTIC_TIMEOUT_MS);
    window.addEventListener("popstate", drop);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", drop);
    };
  }, [optimistic]);

  const target = optimistic?.from === pathname ? optimistic.index : active;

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

  function reset() {
    press.current = null;
    setPressed(false);
    setDrag(null);
  }

  function choose(index: number) {
    if (index !== target) setOptimistic({ index, from: pathname });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    press.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
    };
    setPressed(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.dragging) {
      const dx = Math.abs(e.clientX - p.startX);
      const dy = Math.abs(e.clientY - p.startY);
      // A finger always wobbles a little: that is still a tap.
      if (dx <= DRAG_THRESHOLD || dx < dy) return;
      p.dragging = true;
      try {
        // From now on the bar gets the pointer, so releasing over a link
        // is not a click on that link.
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone: the next up/cancel resets.
      }
    }
    const x = pillLeftAt(e.clientX);
    setDrag({ x, index: indexAt(x) });
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const wasDrag = p.dragging;
    const index = wasDrag ? indexAt(pillLeftAt(e.clientX)) : null;
    reset();
    if (index == null) return; // a tap: the link's own click navigates

    swallowUntil.current = performance.now() + SWALLOW_CLICK_MS;
    if (index !== target) {
      choose(index);
      router.push(SECTIONS[index].href);
    }
  }

  function onClickCapture(e: MouseEvent<HTMLDivElement>) {
    if (performance.now() < swallowUntil.current) {
      e.preventDefault(); // Link checks this and does not navigate
      e.stopPropagation();
    }
  }

  function onLinkClick(e: MouseEvent<HTMLAnchorElement>, index: number) {
    // New tab or window: this page stays, so does the pill.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    choose(index);
  }

  const lit = drag ? drag.index : target;
  const move = drag ? `translateX(${drag.x}px)` : `translateX(${(target ?? 0) * 100}%)`;
  const scale = drag ? 1.06 : pressed ? 0.96 : 1;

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
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        onClickCapture={onClickCapture}
        className="relative mx-auto grid h-16 max-w-md touch-none grid-cols-5 select-none [-webkit-touch-callout:none]"
      >
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/5 p-1.5 motion-reduce:transition-none ${
            drag
              ? "transition-none"
              : "transition-transform duration-[350ms] ease-[cubic-bezier(.3,1.3,.5,1)]"
          } ${target == null && !drag ? "opacity-0" : "opacity-100"}`}
          style={{ transform: move }}
        >
          <span
            className="block h-full w-full rounded-xl bg-accent-soft transition-transform duration-150 ease-out motion-reduce:transition-none"
            style={{ transform: `scale(${scale})` }}
          />
        </span>

        {SECTIONS.map((section, i) => (
          <Link
            key={section.id}
            href={section.href}
            aria-current={active === i ? "page" : undefined}
            draggable={false}
            onClick={(e) => onLinkClick(e, i)}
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
