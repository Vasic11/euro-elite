/** A pulsing red dot and "LIVE"; size comes from the parent's font size. */
export function LiveDot({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center justify-center gap-1 font-display font-bold tracking-wide text-loss ${className}`}
    >
      <span
        aria-hidden
        className="size-1.5 shrink-0 rounded-full bg-loss motion-safe:animate-pulse"
      />
      LIVE
    </span>
  );
}
