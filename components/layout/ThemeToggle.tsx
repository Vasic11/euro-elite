"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

import {
  chooseTheme,
  readThemeChoice,
  subscribeTheme,
  syncThemeColor,
  type ThemeChoice,
} from "./theme";

const NEXT: Record<ThemeChoice, ThemeChoice> = {
  system: "light",
  light: "dark",
  dark: "system",
};

/**
 * One round button that cycles system → light → dark. The server cannot know the
 * stored choice, so during SSR and hydration the snapshot is `null` and the button
 * renders a neutral state (no icon); right after hydration React re-reads the
 * client snapshot and shows the real icon. No hydration mismatch, no setState in
 * an effect.
 */
export function ThemeToggle() {
  const choice = useSyncExternalStore<ThemeChoice | null>(
    subscribeTheme,
    readThemeChoice,
    () => null,
  );

  // In development Strict Mode remounts <html> and drops the attribute the inline
  // script set; put it back before paint. A no-op in production. The theme-color
  // meta tags are rendered by Next after the inline script, so a stored choice is
  // applied to them here (the header is on every page).
  useLayoutEffect(() => {
    const stored = readThemeChoice();
    if (stored !== "system") document.documentElement.setAttribute("data-theme", stored);
    syncThemeColor(stored);
  }, []);

  const label = choice ? `Theme: ${choice}. Switch to ${NEXT[choice]}` : "Theme";

  return (
    <button
      type="button"
      onClick={() => chooseTheme(NEXT[choice ?? readThemeChoice()])}
      aria-label={label}
      title={label}
      // 36 px on a phone (a comfortable tap target in the top bar), 32 px on desktop.
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink md:h-8 md:w-8"
    >
      {choice && <ThemeIcon choice={choice} />}
    </button>
  );
}

export function ThemeIcon({ choice }: { choice: ThemeChoice }) {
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
