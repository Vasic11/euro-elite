"use client";

import { motion } from "framer-motion";
import { useId } from "react";

/**
 * Grupa dugmadi gde je uvek tačno jedno izabrano (npr. pozicija, sortiranje).
 * Sve opcije se vide odmah (jedan klik manje nego meni), a beli "jastučić"
 * glatko klizne do izabrane opcije.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  fill = false,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /**
   * Full width, each option as wide as its label needs plus an equal share of
   * the rest, smaller text under 360px: five options fit a 320px phone.
   * "mobile": like that only below `sm`, the usual pills from `sm`.
   */
  fill?: boolean | "mobile";
}) {
  // Svaka grupa ima svoj layoutId, da se jastučići dve grupe ne mešaju.
  const id = useId();

  const group =
    fill === "mobile"
      ? "flex w-full sm:w-auto sm:shrink-0"
      : fill
        ? "flex w-full"
        : "flex shrink-0";
  const item =
    fill === "mobile"
      ? "max-sm:min-w-0 max-sm:flex-auto max-sm:truncate px-1 text-[13px] min-[360px]:px-2 min-[360px]:text-[15px] sm:px-3.5 sm:text-base"
      : fill
        ? "min-w-0 flex-auto truncate px-1 text-[13px] min-[360px]:px-2 min-[360px]:text-[15px]"
        : "px-3.5 text-base";

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`items-center gap-0.5 rounded-full bg-canvas p-1 ${group}`}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`relative rounded-full py-1.5 font-display font-semibold transition-colors ${item} ${
              selected ? "text-ink" : "text-ink-muted hover:text-ink"
            }`}
          >
            {selected && (
              <motion.span
                layoutId={`segmented-${id}`}
                className="absolute inset-0 rounded-full bg-paper shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
