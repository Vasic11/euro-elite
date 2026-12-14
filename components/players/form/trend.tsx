import type { Trend } from "@/lib/stats/form";

/**
 * Label and colors of a form trend: text, the Form card's left stripe and its
 * badge. The label is always written out, so color never carries it alone.
 */
export const TREND_UI: Record<
  Trend,
  { label: string; className: string; stripe: string; badge: string }
> = {
  up: {
    label: "In form",
    className: "text-win",
    stripe: "bg-win",
    badge: "bg-win/12 text-win",
  },
  down: {
    label: "Cold",
    className: "text-loss",
    stripe: "bg-loss",
    badge: "bg-loss/12 text-loss",
  },
  steady: {
    label: "Steady",
    className: "text-ink-muted",
    stripe: "bg-ink-muted/50",
    badge: "bg-ink-muted/12 text-ink-muted",
  },
};

/** Arrow beside the difference; steady has none (no dot standing in for one). */
export function TrendArrow({
  trend,
  className = "size-5",
}: {
  trend: Trend;
  className?: string;
}) {
  if (trend === "steady") return null;
  return (
    <svg
      viewBox="0 0 16 16"
      className={`shrink-0 self-center ${className} ${trend === "down" ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path
        d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
