"use client";

import { type ReactNode, useState } from "react";

type Category = { key: string; label: string; short: string; panel: ReactNode };

/**
 * Season leaders layout. A row of chips (wrapping, so six fit 320 px) and
 * only the chosen card. Without `compact`, from `lg` every category shows as
 * a card, 3 × 2, and the chips hide; with `compact` (a narrow side column) it
 * stays chips and one card at every width. The lists are server-rendered;
 * this only picks which card shows.
 */
export function LeaderSwitch({
  categories,
  compact = false,
}: {
  categories: Category[];
  compact?: boolean;
}) {
  const [selected, setSelected] = useState(categories[0]?.key);

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="Category"
        className={`flex flex-wrap gap-2 ${compact ? "" : "lg:hidden"}`}
      >
        {categories.map((c) => {
          const checked = c.key === selected;
          return (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={c.label}
              onClick={() => setSelected(c.key)}
              className={`h-9 rounded-full px-3.5 font-display text-base font-bold transition-colors ${
                checked
                  ? "bg-ink text-paper"
                  : "bg-paper text-ink-muted ring-1 ring-line hover:text-ink"
              }`}
            >
              {c.short}
            </button>
          );
        })}
      </div>

      <div className={`grid grid-cols-1 gap-4 ${compact ? "" : "lg:grid-cols-3"}`}>
        {categories.map((c) => (
          <section
            key={c.key}
            className={`min-w-0 rounded-lg bg-paper px-5 pt-4 pb-2 ring-1 ring-line ${
              c.key === selected ? "" : compact ? "hidden" : "max-lg:hidden"
            }`}
          >
            <h3 className="font-display text-xl font-bold">{c.label}</h3>
            <div className="mt-1">{c.panel}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
