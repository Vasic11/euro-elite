/**
 * Osnovna podešavanja za EuroLeague API.
 *
 * Kodovi u API-ju:
 *  - takmičenje: "E" = EuroLeague, "U" = EuroCup
 *  - sezona: "E" + godina početka sezone (2026-27 -> "E2026")
 */
export const EUROLEAGUE_API_BASE = "https://api-live.euroleague.net";

/** Live endpoints (Header, Boxscore…): another host, not on api-live. */
export const EUROLEAGUE_LIVE_API_BASE = "https://live.euroleague.net/api";

export const COMPETITION_CODE = "E";

export const SEASON_CODE = process.env.EUROLEAGUE_SEASON ?? "E2026";

/** Koliko sekundi Next.js keš drži odgovor pre nego što ga osveži (1h). */
export const DEFAULT_REVALIDATE_SECONDS = 60 * 60;

/** "E2026" -> "2026-27", "E1999" -> "1999-00", za prikaz na sajtu. */
export function seasonLabel(code: string): string {
  const year = Number(code.slice(1));
  return Number.isNaN(year) ? code : `${year}-${String(year + 1).slice(2)}`;
}

export const SEASON_LABEL = seasonLabel(SEASON_CODE);

/** Vremenska zona za prikaz datuma utakmica (server radi u UTC-u). */
export const DISPLAY_TIME_ZONE = "Europe/Belgrade";
