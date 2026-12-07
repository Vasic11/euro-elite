/**
 * Final score of a played game in two boxes, home first: the winner's box in
 * accent, the loser's grey. Shared by the schedule (`GameRow`) and the
 * head-to-head list, so a result looks the same everywhere.
 */
export function ScoreBoxes({ home, away }: { home: number; away: number }) {
  return (
    <span className="flex overflow-hidden rounded-md ring-1 ring-line">
      <ScoreBox value={home} won={home > away} />
      <ScoreBox value={away} won={away > home} />
    </span>
  );
}

function ScoreBox({ value, won }: { value: number; won: boolean }) {
  return (
    <span
      className={`w-11 py-1.5 text-center font-display text-xl font-bold tabular-nums sm:w-14 sm:text-2xl ${
        won ? "bg-accent text-on-accent" : "bg-paper text-ink-muted"
      }`}
    >
      {value}
    </span>
  );
}
