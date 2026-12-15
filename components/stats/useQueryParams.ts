"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Fired by `setQuery`: `replaceState` fires no event of its own. */
const EVENT = "querychange";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const read = () => window.location.search;
// On the server (and during hydration) there is no query: the defaults show,
// so the page stays one static entry for every link.
const none = () => "";

/**
 * Table state kept in the URL query (`/players?sort=pts&mode=totals`), so a
 * link opens the table sorted, and a reload keeps it. Read in the browser
 * (not with `searchParams`), so the page stays static. `setQuery` replaces
 * the history entry: sorting never fills the back button's history. A value
 * equal to `null` removes the parameter (the default needs none).
 */
export function useQueryParams(): [
  URLSearchParams,
  (updates: Record<string, string | null>) => void,
] {
  const search = useSyncExternalStore(subscribe, read, none);
  const setQuery = useCallback((updates: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(updates)) {
      if (value == null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [new URLSearchParams(search), setQuery];
}
