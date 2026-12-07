"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

import {
  applyThemeChoice,
  readThemeChoice,
  THEME_STORAGE_KEY,
  type ThemeChoice,
} from "./theme";

const NEXT: Record<ThemeChoice, ThemeChoice> = {
  system: "light",
  light: "dark",
  dark: "system",
};
const CHANGE_EVENT = "themechange";

function subscribe(onChange: () => void) {
  // `storage` fires in other tabs; our own event covers this tab.
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      applyThemeChoice(readThemeChoice());
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * One round button that cycles system → light → dark. The server cannot know the
 * stored choice, so during SSR and hydration the snapshot is `null` and the button
 * renders a neutral state (no icon); right after hydration React re-reads the
 * client snapshot and shows the real icon. No hydration mismatch, no setState in
 * an effect.
 */
export function ThemeToggle() {
  const choice = useSyncExternalStore<ThemeChoice | null>(
    subscribe,
    readThemeChoice,
    () => null,
  );

  // In development Strict Mode remounts <html> and drops the attribute the inline
  // script set; put it back before paint. A no-op in production.
  useLayoutEffect(() => {
    const stored = readThemeChoice();
    if (stored !== "system") document.documentElement.setAttribute("data-theme", stored);
  }, []);

  const label = choice ? `Theme: ${choice}. Switch to ${NEXT[choice]}` : "Theme";

  return (
    <button
      type="button"
      onClick={() => {
        applyThemeChoice(NEXT[choice ?? readThemeChoice()]);
        window.dispatchEvent(new Event(CHANGE_EVENT));
      }}
      aria-label={label}
      title={label}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink sm:h-8 sm:w-8"
    >
      {choice && <ThemeIcon choice={choice} />}
    </button>
  );
}

function ThemeIcon({ choice }: { choice: ThemeChoice }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {choice === "system" && (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
        </>
      )}
      {choice === "light" && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
      {choice === "dark" && <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />}
    </svg>
  );
}
