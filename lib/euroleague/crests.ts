/**
 * Optical size of club crests. Some crest images carry a small mark over a
 * wide wordmark, or are very narrow, so at the same box size they look much
 * smaller than the rest. The factor enlarges the image inside its box (CSS
 * transform, no layout change). Picked by comparing all 20 crests of E2026
 * side by side at the same size (Dec 2026).
 */
export const CREST_SCALE: Record<string, number> = {
  // With a CREST_FOCUS entry: the mark's height × scale is the share of the
  // box it fills, and the scale is large enough that the cut-off text never
  // peeks in at the box edge.
  MIL: 1.45, // round mark 48 % → 70 %
  PAN: 1.4, // ball and stars 59 % → 83 %, "PANATHINAIKOS BC AKTOR" under it
  ULK: 1.25, // stars and badge 70 % → 87 %, "tarfin" under it
  BAR: 1.3, // shield 61 % → 80 %, "BARÇA" under it
  BAS: 1.27, // shield 75 % → 96 % (like Real Madrid's), "KOSNER" above it
  ASV: 1.12, // narrow (41 % of the width)
  BES: 1.1, // narrow (57 % of the width)
};

export function crestScale(code: string): number {
  return CREST_SCALE[code] ?? 1;
}

/**
 * Crests whose mark is not in the middle of the image: the vertical center of
 * the mark, as a fraction of the height. `ClubCrest` moves that point to the
 * middle of its box and clips the rest, so only the mark shows. Milano: the
 * round mark is the top 56 % of the image (48 % of the width) over a
 * full-width "ARMANI" wordmark; scaled around the middle, the mark stayed
 * small and high and the wordmark spilled into the next row. Measured from
 * the image's alpha channel (Dec 2026); with 1.45 the mark is ~70 % of the
 * box, like Real Madrid's or Partizan's crest.
 */
export const CREST_FOCUS: Record<string, number> = {
  MIL: 0.28,
  // Measured the same way (Dec 2026): sponsor or club text in the image made
  // these look smaller than the rest at the same box size.
  PAN: 0.391,
  ULK: 0.357,
  BAR: 0.307,
  BAS: 0.616,
};

/** CSS transform for a crest image, or undefined when it needs none. */
export function crestTransform(code: string): string | undefined {
  const scale = crestScale(code);
  const focus = CREST_FOCUS[code];
  if (focus != null) {
    // The image is as tall as its box, so the % of translateY is of the box.
    const shift = ((0.5 - focus) * scale * 100).toFixed(1);
    return `translateY(${shift}%) scale(${scale})`;
  }
  return scale === 1 ? undefined : `scale(${scale})`;
}

/**
 * Where the crest image sits inside its square box, as % of the box: the same
 * place `crestTransform` moves it to, but as layout (top, left, size), so the
 * browser draws the image at its final size from the source pixels instead of
 * scaling an already drawn bitmap (a transformed 20 px crest came out soft).
 * The image's top in the box is 0.5 - focus × scale; undefined when the crest
 * needs no correction (then it simply fills the box).
 */
export function crestBox(
  code: string,
): { top: string; left: string; size: string } | undefined {
  const scale = crestScale(code);
  const focus = CREST_FOCUS[code] ?? 0.5;
  if (scale === 1 && focus === 0.5) return undefined;
  const pct = (n: number) => `${Number((n * 100).toFixed(2))}%`;
  return {
    top: pct(0.5 - focus * scale),
    left: pct((1 - scale) / 2),
    size: pct(scale),
  };
}

/** True when the crest box must clip the image (`CREST_FOCUS`). */
export function crestClipped(code: string): boolean {
  return code in CREST_FOCUS;
}

/**
 * Crests whose main mark is dark and disappears on the dark theme's cards.
 * Only these get a faint round plate there (`crest-bg`, `crest-ring`); a
 * plate behind every crest made them all look like badges. Dark sponsor
 * wordmarks (Barça, Armani, Kosner) are not a reason: the mark itself stays
 * visible and a faint plate would not make black text readable anyway.
 */
export const CREST_ON_DARK = new Set([
  "ASV", // graphite mark, invisible without a plate
  "VIR", // black disc around the white V
  "BES", // black shield
  "PRS", // black outer ring
]);

export function needsDarkPlate(code: string): boolean {
  return CREST_ON_DARK.has(code);
}
