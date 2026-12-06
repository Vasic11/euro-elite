"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";

export type GameTab = {
  id: string;
  label: string;
  /** Shorter label under `sm`, so every tab fits a phone ("H2H"). */
  shortLabel?: string;
  panel: ReactNode;
};

/**
 * Opens a tab from elsewhere on the page (the head-to-head summary), the same
 * way a tab click does: hash with replaceState (no back-button entry), then a
 * "hashchange" for `GameTabs`. Then the tab bar scrolls to the top (below the
 * navbar) with the new panel under it, and the tab gets focus for keyboards.
 */
export function openGameTab(id: string) {
  window.history.replaceState(window.history.state, "", `#${id}`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  const tab = document.querySelector<HTMLElement>(`[role="tab"][data-tab="${id}"]`);
  if (!tab) return;
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  tab.closest('[role="tablist"]')?.scrollIntoView({
    block: "start",
    behavior: smooth ? "smooth" : "auto",
  });
  tab.focus({ preventScroll: true });
}

/**
 * A link to a tab. A real `href="#id"`, so it works before hydration and
 * opens in a new tab; a plain click goes through `openGameTab`.
 */
export function GameTabLink({
  tab,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  tab: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <a
      href={`#${tab}`}
      aria-label={ariaLabel}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        openGameTab(tab);
      }}
    >
      {children}
    </a>
  );
}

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
    // If the tab bar scrolls sideways on a narrow screen, keep this tab visible.
    buttons.current[tabs.indexOf(tab)]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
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
        // scroll-mt: when a summary link scrolls here, stay clear of the navbar
        // and the sticky Back button under it (64 + 8 + 36 = 108 px).
        className="flex scroll-mt-28 gap-1 overflow-x-auto overflow-y-hidden border-b border-line"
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
              data-tab={tab.id}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab)}
              onKeyDown={(e) => onKeyDown(e, i)}
              // Tighter on phones, so four tabs fit 390 px without scrolling.
              className={`relative shrink-0 px-2.5 py-3 font-display text-lg font-bold transition-colors sm:px-4 sm:text-xl ${
                selected ? "text-ink" : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.shortLabel ? (
                <>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </>
              ) : (
                tab.label
              )}
              {selected && (
                <motion.span
                  layoutId={`${baseId}-indicator`}
                  className="absolute inset-x-2 -bottom-px h-[3px] rounded-t-full bg-accent sm:inset-x-3"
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
