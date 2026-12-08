"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { STATS_LINKS, matchesPrefix } from "./nav";

/**
 * "Stats ▾" in the desktop header. A disclosure (a button that shows a list of
 * links), not an ARIA menu: Tab moves through the links as on any page.
 * Closes on Esc (focus back on the button), a click outside, focus leaving
 * the menu, and a click on one of its links.
 */
export function StatsMenu({
  active,
  linkClassName,
  indicator,
}: {
  active: boolean;
  /** Same look as the other header links. */
  linkClassName: string;
  /** The active-section underline, rendered by the header. */
  indicator: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative flex h-full"
      onBlur={(e) => {
        // Focus moved outside the button and the list (Tab past the last link).
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={`${linkClassName} gap-1`}
      >
        Stats
        <svg
          viewBox="0 0 16 16"
          className={`h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none ${
            open ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
        {active && indicator}
      </button>

      <div
        id={listId}
        hidden={!open}
        className="absolute top-full left-0 z-50 mt-1 w-64 rounded-lg border border-line bg-paper p-1.5 shadow-[0_16px_36px_-6px_rgb(0_0_0/0.28),0_2px_6px_rgb(0_0_0/0.08)]"
      >
        <ul>
          {STATS_LINKS.map((link) => {
            const current = matchesPrefix(pathname, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`block rounded-md px-3 py-2 outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent ${
                    current ? "bg-accent-soft" : ""
                  }`}
                >
                  <span className="block font-display text-lg leading-tight font-semibold">
                    {link.label}
                  </span>
                  <span className="block text-xs text-ink-muted">{link.description}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-1.5 border-t border-line pt-1.5">
          <Link
            href="/stats"
            aria-current={pathname === "/stats" ? "page" : undefined}
            onClick={() => setOpen(false)}
            className="block rounded-md px-3 py-2 text-sm font-semibold text-accent-ink outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent"
          >
            All stats
          </Link>
        </div>
      </div>
    </div>
  );
}
