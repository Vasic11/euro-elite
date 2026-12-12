import Link from "next/link";

/**
 * Looks like `Segmented`, but every option is a link to its own page (e.g.
 * "By round" / "By date"), so the choice lives in the URL. The page on screen
 * is `aria-current="page"`; with none current, every option is a plain link.
 */
export function SegmentedNav({
  label,
  options,
}: {
  label: string;
  options: { href: string; label: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex shrink-0 items-center gap-0.5 rounded-full bg-canvas p-1">
        {options.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              aria-current={option.current ? "page" : undefined}
              className={`block rounded-full px-3.5 py-1.5 font-display text-base font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                option.current
                  ? "bg-paper text-ink shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
