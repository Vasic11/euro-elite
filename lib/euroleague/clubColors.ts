/**
 * Primarne boje klubova. API ih ne vraća, pa ih čuvamo sami.
 * Boje su približne (iz dresova i grbova). Ako neka ne odgovara, menja se samo ovde.
 * Ključ je kod kluba iz API-ja (/v2/.../clubs).
 */
const CLUB_COLORS: Record<string, string> = {
  ASV: "#3d434c", // LDLC ASVEL (grafit, kao njihov crno-sivi grb)
  BAR: "#a50044", // FC Barcelona
  BAS: "#213a70", // Baskonia
  BES: "#1a1a1a", // Besiktas
  DUB: "#23314a", // Dubai
  HTA: "#e21c23", // Hapoel Tel Aviv
  IST: "#0a3d8f", // Anadolu Efes
  MAD: "#2c5bb5", // Real Madrid
  MIL: "#d6001c", // Olimpia Milano
  MUN: "#dc052d", // Bayern
  OLY: "#e2001a", // Olympiacos
  PAM: "#eb6608", // Valencia
  PAN: "#00843d", // Panathinaikos
  PAR: "#1a1a1a", // Partizan
  PRS: "#2b2d6e", // Paris
  RED: "#d2122e", // Crvena Zvezda
  TEL: "#ffd100", // Maccabi
  ULK: "#102a5c", // Fenerbahce
  VIR: "#1a1a1a", // Virtus
  ZAL: "#006b3a", // Zalgiris
};

/** Every club with a color, for tests that check all of them. */
export const CLUB_CODES_FOR_TEST = Object.keys(CLUB_COLORS);

/** Boja kluba; za nepoznat klub vraća narandžastu boju sajta. */
export function clubColor(code: string): string {
  return CLUB_COLORS[code] ?? "#f56e0f";
}

/** WCAG relative luminance of a "#rrggbb" color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two "#rrggbb" colors (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text on a club color surface: white if it reads, else the site's dark ink. */
export const LIGHT_TEXT = "#ffffff";
const DARK_TEXT = "#14161a";
/** AA for normal text: every line on the card is at least this. */
const MIN_CONTRAST = 4.5;
/** Above this a color is nearly white: the card would vanish on a white page. */
const MAX_LUMINANCE = 0.8;

export type ClubSurface = { background: string; text: string };

/**
 * Colors of a card filled with a club color (the MVP leader). All text on it
 * is one solid color, white when it reaches 4.5:1, otherwise dark. Null when
 * the color cannot carry text (no choice reaches 4.5:1) or is nearly white;
 * the card then uses the site's own surface instead.
 */
export function surfaceFor(background: string): ClubSurface | null {
  if (luminance(background) > MAX_LUMINANCE) return null;
  for (const text of [LIGHT_TEXT, DARK_TEXT]) {
    if (contrastRatio(text, background) >= MIN_CONTRAST) return { background, text };
  }
  return null;
}

/** `surfaceFor` the club's color. */
export function clubSurface(code: string): ClubSurface | null {
  return surfaceFor(clubColor(code));
}

/** `text` laid over `background` at `alpha` (0..1), as "#rrggbb". */
function blend(text: string, background: string, alpha: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) =>
      Math.round(channel(text, i) * alpha + channel(background, i) * (1 - alpha))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/**
 * Secondary text on a club surface (a losing score, a record line): the
 * surface's text color pulled toward the background as far as it still keeps
 * 4.5:1, never below 60%. On a color with little room it stays the full text
 * color, so a muted line never fails contrast.
 */
export function mutedText({ background, text }: ClubSurface): string {
  for (const alpha of [0.6, 0.7, 0.8, 0.9]) {
    const muted = blend(text, background, alpha);
    if (contrastRatio(muted, background) >= MIN_CONTRAST) return muted;
  }
  return text;
}
