/**
 * Optical size of club crests. Some crest images carry a small mark over a
 * wide wordmark, or are very narrow, so at the same box size they look much
 * smaller than the rest. The factor enlarges the image inside its box (CSS
 * transform, no layout change). Picked by comparing all 20 crests of E2026
 * side by side at the same size (Dec 2026).
 */
export const CREST_SCALE: Record<string, number> = {
  MIL: 1.3, // small round mark over a full-width "ARMANI"
  PAN: 1.2, // small clover, the name under it
  ULK: 1.12, // narrow (55 % of the width)
  ASV: 1.12, // narrow (41 % of the width)
  BES: 1.1, // narrow (57 % of the width)
};

export function crestScale(code: string): number {
  return CREST_SCALE[code] ?? 1;
}
