"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BackArrow, BackLink } from "./BackLink";

/** Visina navbara (`h-16`); traka se pojavljuje tik ispod njega. */
const NAVBAR_PX = 64;

/**
 * Obično BackLink dugme, plus mala lepljiva kopija ispod navbara koja se pojavi
 * tek kad original ode iznad ekrana. Kopija je `fixed`, pa se sadržaj ne pomera,
 * a sa prefers-reduced-motion samo izbledi (bez klizanja).
 */
export function StickyBackLink({ href, label }: { href: string; label: string }) {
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

  const offset = reduceMotion ? 0 : -6;

  return (
    <>
      <div ref={anchor} className="w-fit">
        <BackLink href={href} label={label} />
      </div>

      <AnimatePresence>
        {stuck && (
          <motion.div
            key="sticky-back"
            initial={{ opacity: 0, y: offset }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: offset }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="pointer-events-none fixed inset-x-0 top-16 z-40"
          >
            <div className="mx-auto max-w-7xl px-4 pt-2 sm:px-8">
              <Link
                href={href}
                className="group pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-paper/90 pr-4 pl-1.5 font-display text-base font-bold shadow-[0_4px_14px_-6px_rgb(0_0_0/0.25)] ring-1 ring-line backdrop-blur-md transition-colors hover:bg-ink hover:text-white hover:ring-ink"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-ink transition-transform duration-300 group-hover:-translate-x-0.5">
                  <BackArrow className="h-3.5 w-3.5" />
                </span>
                {label}
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
