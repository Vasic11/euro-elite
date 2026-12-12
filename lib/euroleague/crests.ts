/**
 * Optical size of club crests. Some crest images carry a small mark over a
 * wide wordmark, or are very narrow, so at the same box size they look much
 * smaller than the rest. The factor enlarges the image inside its box (CSS
 * transform, no layout change). Picked by comparing all 20 crests of E2026
 * side by side at the same size (Dec 2026).
 */
export const CREST_SCALE: Record<string, number> = {
  MIL: 1.45, // see CREST_FOCUS
  PAN: 1.2, // small clover, the name under it
  ULK: 1.12, // narrow (55 % of the width)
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
