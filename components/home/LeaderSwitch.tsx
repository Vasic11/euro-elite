"use client";

import { type ReactNode, useState } from "react";

type Category = { key: string; label: string; short: string; panel: ReactNode };

/**
 * Season leaders layout. With `compact` (the home page): ONE card, the chips
 * on top inside it (wrapping, so six fit 320 px) like Month / Season in the
 * MVP race card, then the chosen list. Without `compact`: chips above the
 * cards on a phone, every category as a card, 3 × 2, from `lg`. The lists
 * are server-rendered; this only picks which one shows.
 */
export function LeaderSwitch({
  categories,
  compact = false,
}: {
  categories: Category[];
  compact?: boolean;
}) {
  const [selected, setSelected] = useState(categories[0]?.key);

  const chips = (
    <div
      role="radiogroup"
      aria-label="Category"
      className={`flex min-h-10 flex-wrap items-center gap-1.5 sm:gap-2 ${compact ? "" : "lg:hidden"}`}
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
            className={`h-9 rounded-full px-2.5 font-display text-base font-bold transition-colors sm:px-3.5 ${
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
  );

  if (compact) {
    const active = categories.find((c) => c.key === selected) ?? categories[0];
    return (
      // Same frame as the MVP race card, so both start and read alike
      <div className="space-y-3 rounded-lg bg-paper p-4 ring-1 ring-line sm:p-5">
        {chips}
        {categories.map((c) => (
          <section key={c.key} hidden={c !== active} className="min-w-0">
            <h3 className="font-display text-xl font-bold">{c.label}</h3>
            <div className="mt-1">{c.panel}</div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {chips}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {categories.map((c) => (
          <section
            key={c.key}
            className={`min-w-0 rounded-lg bg-paper px-5 pt-4 pb-2 ring-1 ring-line ${
              c.key === selected ? "" : "max-lg:hidden"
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
