"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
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
  // The tab bar sticks on a phone, so scroll its (non-sticky) wrapper instead.
  tab.closest("[data-game-tabs]")?.scrollIntoView({
    block: "start",
    behavior: smooth ? "smooth" : "auto",
  });
  tab.focus({ preventScroll: true });
}

/** Hashes of the tabs before the redesign, so old links still open them. */
const ALIASES: Record<string, string> = { "box-score": "box", "team-stats": "stats" };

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

const readHash = () => {
  const hash = window.location.hash.slice(1);
  return ALIASES[hash] ?? hash;
};
// On the server (and during hydration) there is no hash: the first tab shows.
const noHash = () => "";

/**
 * Game center tabs. Every panel is already rendered on the server (the page
 * stays static, one ISR entry); this only picks which one is visible. The
 * active tab lives in the hash (#box), so a link opens it directly; the
 * first tab has no hash. Keyboard as in WAI-ARIA tabs: arrows, Home and End.
 */
export function GameTabs({
  tabs,
  label,
  stickUnder = "score-bar",
  back,
}: {
  tabs: GameTab[];
  label: string;
  /**
   * A compact Back (`BackIcon`) for the start of the bar while it is stuck on
   * a phone; the floating Back pill hides meanwhile, so it never covers a tab.
   */
  back?: ReactNode;
  /**
   * What the tab bar sticks under on a phone: the game page's score bar, or
   * just the navbar (the player page).
   */
  stickUnder?: "score-bar" | "navbar";
}) {
  const hash = useSyncExternalStore(subscribe, readHash, noHash);
  const active = tabs.find((t) => t.id === hash) ?? tabs[0];
  const baseId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const reduceMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  // Where the bar sticks below lg: under the navbar (64 px) or also under the
  // game page's score bar (108 px).
  const stickTop = stickUnder === "navbar" ? 64 : 108;

  // Stuck = the bar's starting point has scrolled above where it sticks.
  // A scroll listener, not an IntersectionObserver: a jump (anchor, restored
  // scroll) from below the screen to above it never "intersects" on the way,
  // so the observer would not fire.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      setStuck(el.getBoundingClientRect().top < stickTop);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [stickTop]);

  // Tell the floating Back pill (BackButton) to step aside.
  useEffect(() => {
    if (!back) return;
    const html = document.documentElement;
    if (stuck) html.dataset.tabsStuck = "";
    else delete html.dataset.tabsStuck;
    return () => {
      delete html.dataset.tabsStuck;
    };
  }, [stuck, back]);

  // Keep the active tab in view when the bar scrolls sideways (a 320 px phone
  // with the Back icon in front): on a tab change and whenever the bar's
  // width changes (the icon sliding in or out).
  useEffect(() => {
    const bar = list.current;
    const button = buttons.current[tabs.indexOf(active)];
    if (!bar || !button) return;
    const reveal = () => {
      const b = bar.getBoundingClientRect();
      const t = button.getBoundingClientRect();
      if (t.left < b.left) bar.scrollLeft -= b.left - t.left;
      else if (t.right > b.right) bar.scrollLeft += t.right - b.right;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [active, tabs]);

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
    // Deep in a long panel with the bar stuck on top: start the new panel at
    // its top instead of somewhere in its middle.
    const el = root.current;
    if (el) {
      const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      if (el.getBoundingClientRect().top < offset - 1)
        el.scrollIntoView({ block: "start" });
    }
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
    // scroll-mt: when a link scrolls here, stay clear of the navbar and the
    // sticky Back button under it (64 + 8 + 36 = 108 px); on a phone, of the
    // navbar and the score bar (64 + 44 = 108 px), where the tab bar sticks
    // (only the navbar, 64 px, with `stickUnder="navbar"`).
    <div
      ref={root}
      data-game-tabs
      className={`relative scroll-mt-28 space-y-6 ${
        stickUnder === "navbar" ? "max-lg:scroll-mt-16" : "max-lg:scroll-mt-[6.75rem]"
      }`}
    >
      <div
        ref={sentinel}
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
      />
      <div
        className={`flex max-lg:sticky max-lg:z-30 max-lg:bg-canvas ${
          stickUnder === "navbar" ? "max-lg:top-16" : "max-lg:top-[6.75rem]"
        }`}
      >
        {back && (
          // Only while stuck on a phone: slides in and the tabs start after it.
          <div
            className={`flex shrink-0 items-center overflow-hidden border-b border-line transition-[width,opacity] duration-200 motion-reduce:transition-none lg:hidden ${
              stuck ? "w-11 opacity-100" : "invisible w-0 opacity-0"
            }`}
          >
            {back}
          </div>
        )}
        <div
          ref={list}
          role="tablist"
          aria-label={label}
          // overflow-y-hidden: the indicator sits 1px over the border, which
          // would otherwise give the scroll container a vertical scrollbar.
          // Scrolls sideways when the tabs do not fit, without a scrollbar.
          className="flex min-w-0 flex-1 [scrollbar-width:none] gap-1 overflow-x-auto overflow-y-hidden border-b border-line [&::-webkit-scrollbar]:hidden"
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
