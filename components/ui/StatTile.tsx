import type { CountFormat } from "@/lib/stats/countFormat";

import { CountUp } from "./CountUp";

/**
 * Jedna statistika: velika vrednost i labela ispod. Sa `count` broj se jednom
 * "odbroji" kad uđe u ekran (samo za istaknute brojeve, nikad u tabelama).
 */
export function StatTile({
  label,
  value,
  count,
  suffix,
  accent = false,
  size = "lg",
  className = "",
}: {
  label: string;
  value?: string;
  count?: { value: number } & CountFormat;
  suffix?: string;
  accent?: boolean;
  size?: "lg" | "sm";
  /** Extra classes for the value (e.g. a trend color). */
  className?: string;
}) {
  const big = size === "lg";
  return (
    <div
      className={`flex flex-col-reverse ${big ? "border-t-2 pt-2" : "border-t pt-2"} ${accent ? "border-accent" : "border-line"}`}
    >
      <dt className={`${big ? "text-sm" : "text-xs"} text-ink-muted`}>{label}</dt>
      <dd
        className={`font-display leading-none font-bold ${big ? "text-5xl" : "text-3xl"} ${accent ? "text-accent-ink" : ""} ${className}`}
      >
        {count ? <CountUp {...count} /> : value}
        {suffix && (
          <span className="ml-0.5 text-lg font-semibold text-ink-faint">{suffix}</span>
        )}
      </dd>
    </div>
  );
}
