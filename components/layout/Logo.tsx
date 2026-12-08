/**
 * A ball in an orange square with a cut corner, the same corner as on the cards.
 * The lines use `on-accent`, not white: white on #ff8a3d is only ~2.3:1, below
 * the 3:1 a graphic needs; the dark on-accent is ~7.7:1 in both themes.
 */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M0 0h32v24l-8 8H0z" className="fill-accent" />
      <g fill="none" className="stroke-on-accent">
        <circle cx="15" cy="15" r="8.5" strokeWidth="2" />
        <path
          d="M6.5 15h17M15 6.5v17M9 9c3 3 3 9 0 12M21 9c-3 3-3 9 0 12"
          strokeWidth="1.6"
        />
      </g>
    </svg>
  );
}

/** Logo plus the "EuroElite" wordmark. */
export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <Logo />
      <span className="font-display text-2xl leading-none font-extrabold tracking-tight">
        Euro<span className="text-accent-ink">Elite</span>
      </span>
    </span>
  );
}
