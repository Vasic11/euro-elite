/**
 * Oznaka za igrača koji nije bio u sastavu na poslednjoj utakmici svog tima.
 * Namerno ne piše "Injured": API ne kaže razlog (povreda, bolest, odluka trenera).
 */
export function MissedGameBadge({
  className = "",
  compact = false,
}: {
  className?: string;
  /** Small, beside a name in a table row (the club roster). */
  compact?: boolean;
}) {
  return (
    <span
      title="Not in the squad for his team's last game"
      className={`inline-flex items-center gap-1 rounded bg-loss font-display font-bold whitespace-nowrap text-white ${
        compact ? "px-1 text-[11px] leading-4" : "px-2 py-0.5 text-sm"
      } ${className}`}
    >
      <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
        <path
          d="M6 1v7M6 10.2v.8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      Missed last game
    </span>
  );
}
