"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useRef, useState } from "react";

import { canGoBackInApp, currentNavigationIndex } from "@/lib/navigation/back";

import { BackArrow, BackLink } from "./BackLink";

/** Visina navbara (`h-16`); traka se pojavljuje tik ispod njega. */
const NAVBAR_PX = 64;

/**
 * The one Back button (team, player and game pages).
 *
 * It is a real link to the default list (`fallback`: All teams, Players,
 * Games), so it works without JavaScript and middle-click opens the list. On a
 * plain click, if the previous page in this tab is ours, it acts like the
 * browser's back instead (`router.back()`), which returns the user exactly
 * where they were, with the same scroll.
 *
 * Plus a small sticky copy under the navbar that appears once the original
 * scrolls off the top; `fixed`, so the content never shifts, and with
 * prefers-reduced-motion it only fades.
 */
export function BackButton({
  fallback,
  floating = "always",
}: {
  fallback: string;
  /**
   * "gutter": the sticky copy only where the screen has an empty margin next
   * to the content (2xl, 1536px+), placed in that margin, so it never covers
   * a card (the game page, which also has its own score bar on a phone).
   * Default: on every width, over the content's left edge.
   */
  floating?: "always" | "gutter";
}) {
  const router = useRouter();
  const anchor = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    // Prikaži kopiju samo kad je original iznad ekrana (skrolovano naniže),
    // ne kad je ispod njega.
    const observer = new IntersectionObserver(
      ([entry]) => {
        setStuck(!entry.isIntersecting && entry.boundingClientRect.top < NAVBAR_PX);
      },
      { rootMargin: `-${NAVBAR_PX}px 0px 0px 0px` },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    // Leave new-tab / new-window clicks to the browser: they open the list.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (!canGoBackInApp(currentNavigationIndex(window))) return; // the Link opens the list
    event.preventDefault();
    router.back();
  }

  const offset = reduceMotion ? 0 : -6;

  return (
    <>
      <div ref={anchor} className="w-fit">
        <BackLink href={fallback} label="Back" onClick={onClick} />
      </div>

      <AnimatePresence>
        {stuck && (
          <motion.div
            key="sticky-back"
            initial={{ opacity: 0, y: offset }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: offset }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className={`pointer-events-none fixed inset-x-0 top-16 z-40 ${
              floating === "gutter" ? "max-2xl:hidden" : ""
            }`}
          >
            {/* Gutter: at 1536px the content starts 160px from the edge; the pill is ~100px */}
            <div
              className={
                floating === "gutter"
                  ? "px-4 pt-2"
                  : "mx-auto max-w-7xl px-4 pt-2 sm:px-8"
              }
            >
              <Link
                href={fallback}
                onClick={onClick}
                className="group pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-paper/90 pr-4 pl-1.5 font-display text-base font-bold shadow-[0_4px_14px_-6px_rgb(0_0_0/0.25)] ring-1 ring-line backdrop-blur-md transition-colors outline-none hover:bg-ink hover:text-paper hover:ring-ink focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent transition-transform duration-300 group-hover:-translate-x-0.5">
                  <BackArrow className="h-3.5 w-3.5" />
                </span>
                Back
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
