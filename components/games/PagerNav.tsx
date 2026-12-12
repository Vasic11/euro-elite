import Link from "next/link";

import { type PagerItem, PagerMenu } from "./PagerMenu";

type Step = { href: string; label: string } | null;

/**
 * "‹ Round 15 ▾ ›": previous and next are plain links (disabled at the ends),
 * the middle opens the list of every round or day (`PagerMenu`). All state is
 * in the URL.
 */
export function PagerNav({
  label,
  title,
  menuLabel,
  items,
  prev,
  next,
}: {
  /** Accessible name of the whole bar ("Rounds"). */
  label: string;
  /** What is on screen ("Round 15", "Thu 10 Dec"). */
  title: string;
  menuLabel: string;
  items: PagerItem[];
  /** `label` is read by screen readers, e.g. "Previous round (14)". */
  prev: Step;
  next: Step;
}) {
  return (
    <nav
      aria-label={label}
      className="flex items-center justify-between gap-2 rounded-full bg-paper p-1 ring-1 ring-line"
    >
      <Arrow step={prev} direction="prev" />
      <PagerMenu
        label={title}
        menuLabel={menuLabel}
        items={items}
        buttonClassName="font-display text-2xl leading-none font-extrabold uppercase"
      />
      <Arrow step={next} direction="next" />
    </nav>
  );
}

function Arrow({ step, direction }: { step: Step; direction: "prev" | "next" }) {
  const icon = (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <path
        d={direction === "prev" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  const base = "grid size-11 shrink-0 place-items-center rounded-full";

  if (!step) {
    return (
      <span aria-hidden className={`${base} text-ink-faint opacity-40`}>
        {icon}
      </span>
    );
  }
  return (
    <Link
      href={step.href}
      aria-label={step.label}
      className={`${base} bg-canvas text-ink transition-colors outline-none hover:bg-accent hover:text-on-accent focus-visible:ring-2 focus-visible:ring-accent`}
    >
      {icon}
    </Link>
  );
}
