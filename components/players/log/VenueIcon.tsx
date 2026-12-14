/**
 * Home or away as a small icon: a house for a home game, a plane for an
 * away one. The icon is decorative; the word is there for screen readers
 * (`sr-only`) and as a tooltip on hover.
 */
export function VenueIcon({
  home,
  className = "",
}: {
  home: boolean;
  className?: string;
}) {
  const label = home ? "Home" : "Away";
  return (
    <span
      title={label}
      className={`inline-flex shrink-0 items-center text-ink-muted ${className}`}
    >
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden fill="currentColor">
        {home ? (
          <path d="M8 1.8 1.2 7.6h1.9V14h3.8v-3.6h2.2V14h3.8V7.6h1.9L8 1.8Z" />
        ) : (
          // A plane seen from above, nose to the upper right.
          <path
            transform="rotate(45 8 8)"
            d="M8 1c.75 0 1.15.85 1.15 1.9v3.3l4.85 2.9v1.45L9.15 9.1v2.75l1.65 1.25v1.15L8 13.6l-2.8.65V13.1l1.65-1.25V9.1L2 10.55V9.1l4.85-2.9V2.9C6.85 1.85 7.25 1 8 1Z"
          />
        )}
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
