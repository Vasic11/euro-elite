"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";

export type GameTab = { id: string; label: string; panel: ReactNode };

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const readHash = () => window.location.hash.slice(1);
// On the server (and during hydration) there is no hash: the first tab shows.
const noHash = () => "";

/**
 * Game center tabs. Every panel is already rendered on the server (the page
 * stays static, one ISR entry); this only picks which one is visible. The
 * active tab lives in the hash (#box-score), so a link opens it directly; the
 * first tab has no hash. Keyboard as in WAI-ARIA tabs: arrows, Home and End.
 */
export function GameTabs({ tabs, label }: { tabs: GameTab[]; label: string }) {
  const hash = useSyncExternalStore(subscribe, readHash, noHash);
  const active = tabs.find((t) => t.id === hash) ?? tabs[0];
  const baseId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const reduceMotion = useReducedMotion();

  function select(tab: GameTab) {
    const url =
      tab === tabs[0] ? window.location.pathname + window.location.search : `#${tab.id}`;
    // replaceState: switching tabs should not fill the back button's history.
    // It fires no "hashchange", so we send one for useSyncExternalStore.
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }

  function onKeyDown(e: KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : e.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next == null) return;
    e.preventDefault();
    select(tabs[next]);
    buttons.current[next]?.focus();
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label={label}
        // overflow-y-hidden: the indicator sits 1px over the border, which
        // would otherwise give the scroll container a vertical scrollbar.
        className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line"
      >
        {tabs.map((tab, i) => {
          const selected = tab === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`relative shrink-0 px-4 py-3 font-display text-xl font-bold transition-colors ${
                selected ? "text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
              {selected && (
                <motion.span
                  layoutId={`${baseId}-indicator`}
                  className="absolute inset-x-3 -bottom-px h-[3px] rounded-t-full bg-accent"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 500, damping: 40 }
                  }
                />
              )}
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab !== active}
          className="space-y-6"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
