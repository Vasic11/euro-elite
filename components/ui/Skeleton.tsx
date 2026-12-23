/** A grey block in place of text that is on its way; the size comes from `className`. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-skeleton=""
      className={`inline-block rounded bg-line motion-safe:animate-pulse ${className}`}
    />
  );
}
