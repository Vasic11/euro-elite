/**
 * Whether the Back button can act like the browser's back and stay on our site.
 *
 * The Navigation API lists only this tab's history entries from our own origin,
 * so `currentEntry.index > 0` means the previous page is one of ours (also
 * after a reload). Without the API (older browsers) we cannot tell where the
 * previous entry leads, so Back takes the safe path: the default list.
 */
export function canGoBackInApp(navigationIndex: number | null | undefined): boolean {
  return navigationIndex != null && navigationIndex > 0;
}

type WithNavigation = { navigation?: { currentEntry?: { index: number } | null } };

/**
 * `navigation.currentEntry.index` in the browser, `undefined` where it is
 * missing. Takes any object because TypeScript's DOM types may lack the API.
 */
export function currentNavigationIndex(win: object): number | undefined {
  return (win as WithNavigation).navigation?.currentEntry?.index;
}
