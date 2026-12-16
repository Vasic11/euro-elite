"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Whether the 404 page is on screen. The path alone cannot tell: a 404
 * inside a section (`/players/nope`, `/games/99999` from `notFound()`) has
 * the section's prefix, and the navigation would mark it active. The 404
 * page mounts `NotFoundMarker`; the header, the bottom bar and the Stats
 * menu read `useNotFoundPage`. A count, not a boolean, so a quick 404 → 404
 * navigation (new marker mounts before the old one unmounts) stays true.
 */
let mounted = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNotFoundPage(): boolean {
  // The server cannot know (the layout renders before the page), so the
  // first paint of an in-section 404 may light its section until hydration.
  return useSyncExternalStore(
    subscribe,
    () => mounted > 0,
    () => false,
  );
}

/** Rendered by app/not-found.tsx; draws nothing. */
export function NotFoundMarker() {
  useEffect(() => {
    mounted += 1;
    emit();
    return () => {
      mounted -= 1;
      emit();
    };
  }, []);
  return null;
}
