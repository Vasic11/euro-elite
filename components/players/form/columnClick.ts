/** The game page, with `?from=` so its back link returns to the profile. */
export function gameHref(gameCode: number, playerCode: string): string {
  return `/games/${gameCode}?from=${encodeURIComponent(`/players/${playerCode}`)}`;
}

/**
 * What a click on a chart column does:
 * - `tooltip`: touch (or pen) only shows the tooltip; its "Open game" link navigates;
 * - `browser`: a modified click (new tab, new window) is left to the browser;
 * - `navigate`: mouse or keyboard (Enter) opens the game in the app;
 * - `none`: a column that is not a link ("—", not with the club).
 *
 * @param pointerType from the `pointerdown` before the click; null for keyboard
 */
export function columnClick({
  linked,
  pointerType,
  modified,
}: {
  linked: boolean;
  pointerType: string | null;
  modified: boolean;
}): "tooltip" | "browser" | "navigate" | "none" {
  if (pointerType === "touch" || pointerType === "pen") return "tooltip";
  if (!linked) return "none";
  return modified ? "browser" : "navigate";
}
