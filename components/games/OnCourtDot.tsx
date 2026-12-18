/**
 * A small green dot after a player's name in the live box score: he is on the
 * court right now. The text is for screen readers; `OnCourtLegend` explains
 * the dot to everyone else.
 */
export function OnCourtDot() {
  return (
    <>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-win" />
      <span className="sr-only"> (on court)</span>
    </>
  );
}

export function OnCourtLegend() {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="size-1.5 rounded-full bg-win" />
      On court
    </span>
  );
}
