"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import type { TeamSummary } from "@/lib/euroleague/types";

import { ClubCrest } from "./ClubCrest";

export type PagerItem = {
  href: string;
  label: string;
  /** The page on screen (`aria-current="page"`, check mark). */
  current?: boolean;
  /** Small text after the label, e.g. "current" or "R15". */
  note?: string;
  /** A club item shows its crest. */
  team?: TeamSummary;
};

/**
 * A disclosure button that opens a list of links: rounds, game days or clubs.
 * Links, not `router.push`: every choice is its own static URL, so it can be
 * shared, Back works and a middle click opens a new tab. Closes on Escape
 * (focus back on the button), on a click outside and on choosing a link.
 */
export function PagerMenu({
  label,
  menuLabel,
  items,
  align = "center",
  buttonClassName = "",
}: {
  /** Text of the button. */
  label: React.ReactNode;
  /** Accessible name of the list ("Rounds"). */
  menuLabel: string;
  items: PagerItem[];
  align?: "center" | "right";
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    // The page on screen is in view when the list opens (round 30 of 38).
    // scrollTop, not scrollIntoView: that would scroll the page as well.
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (list && current) {
      list.scrollTop =
        current.offsetTop - list.clientHeight / 2 + current.clientHeight / 2;
    }

    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex min-h-11 max-w-full min-w-0 items-center gap-2 rounded-full px-3 transition-colors outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent ${buttonClassName}`}
      >
        <span className="min-w-0 truncate">{label}</span>
        <svg
          viewBox="0 0 12 12"
          className={`size-3 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={id}
          aria-label={menuLabel}
          className={`absolute top-full z-50 mt-1.5 max-h-80 w-64 max-w-[calc(100vw-2rem)] scrollbar-thin overflow-y-auto overscroll-contain rounded-2xl border border-line bg-paper p-1.5 shadow-xl ${
            align === "right" ? "right-0" : "left-1/2 -translate-x-1/2"
          }`}
        >
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.current ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm transition-colors outline-none hover:bg-canvas focus-visible:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
                  item.current ? "font-semibold text-accent-ink" : ""
                }`}
              >
                {item.team && (
                  <ClubCrest team={item.team} className="size-5" width={40} />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {item.label}
                  {item.note && (
                    <span className="ml-1.5 font-normal text-ink-faint">{item.note}</span>
                  )}
                </span>
                {item.current && <span aria-hidden>✓</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
