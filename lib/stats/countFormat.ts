/**
 * How a highlighted number is written, in the final HTML and in every frame of
 * its count-up, so the animation ends exactly on the text the server rendered.
 */
export type CountFormat = {
  /** Fixed decimals, like `formatStat` (default 1). */
  decimals?: number;
  /** Always show the sign: "+1.5", "+0.0", "−2.3" (a difference). */
  signed?: boolean;
};

/** U+2212, as wide as "+" in tabular figures (the hyphen is narrower). */
const MINUS = "−";

export function formatCount(
  value: number,
  { decimals = 1, signed = false }: CountFormat = {},
) {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  // -0.04 rounds to -0: it should read 0.0, never "−0.0".
  const magnitude = Math.abs(rounded).toFixed(decimals);
  if (rounded < 0) return `${MINUS}${magnitude}`;
  return signed ? `+${magnitude}` : magnitude;
}
