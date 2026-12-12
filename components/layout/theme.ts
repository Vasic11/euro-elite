/**
 * Theme choice: "system" follows prefers-color-scheme (pure CSS, see globals.css),
 * "light" / "dark" are stored in localStorage and set as data-theme on <html>.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/** Fired in this tab after the choice changes (`storage` only fires in other tabs). */
export const THEME_CHANGE_EVENT = "themechange";

/**
 * `--bg` of each theme, for <meta name="theme-color"> (the browser bar on a
 * phone). A meta tag cannot read CSS variables, so these must match globals.css.
 */
export const THEME_COLORS = { light: "#f3f4f6", dark: "#0f1115" } as const;

/**
 * Inline script for <head>. Plain ES5 in a string, because it runs before any
 * bundle loads. localStorage can throw (privacy mode, blocked storage), hence try.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

/**
 * Inline script for <head>: remembers whether the last input was a pointer
 * (mouse, touch, pen) or the keyboard, as `data-input="pointer"` on <html>.
 * globals.css hides the focus ring after a pointer, so a tapped or clicked
 * button never keeps an orange ring, whatever a browser's own :focus-visible
 * heuristic decides; any key brings the ring back.
 */
export const INPUT_MODALITY_SCRIPT = `(function(){var d=document.documentElement;addEventListener("pointerdown",function(){d.setAttribute("data-input","pointer")},true);addEventListener("keydown",function(e){if(!e.metaKey&&!e.ctrlKey&&!e.altKey)d.removeAttribute("data-input")},true)})()`;

export function readThemeChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

/**
 * Points the theme-color meta tags at the chosen theme. Next renders one tag per
 * color scheme (`media`); a stored choice overrides both, "system" restores them.
 */
export function syncThemeColor(choice: ThemeChoice) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )) {
    const scheme =
      choice === "system" ? (meta.media.includes("dark") ? "dark" : "light") : choice;
    meta.content = THEME_COLORS[scheme];
  }
}

/** Applies the choice to <html> and remembers it. */
export function applyThemeChoice(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  syncThemeColor(choice);

  try {
    if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Storage blocked: the theme still applies for this page view.
  }
}

/** Sets the choice and tells every theme control in this tab. */
export function chooseTheme(choice: ThemeChoice) {
  applyThemeChoice(choice);
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/** For useSyncExternalStore: changes from this tab and from other tabs. */
export function subscribeTheme(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      applyThemeChoice(readThemeChoice());
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}
