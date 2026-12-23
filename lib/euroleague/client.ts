import "server-only";

import type { z } from "zod";

import {
  DEFAULT_REVALIDATE_SECONDS,
  EUROLEAGUE_API_BASE,
  EUROLEAGUE_LIVE_API_BASE,
  SEASON_CODE,
} from "./config";
import { parseLiveBody } from "./schemas";

export class EuroleagueApiError extends Error {
  constructor(
    message: string,
    readonly path: string,
    readonly status?: number,
    /** `Retry-After` of a 429 (Cloudflare rate limit), as the API sent it. */
    readonly retryAfter?: string | null,
  ) {
    super(message);
    this.name = "EuroleagueApiError";
  }
}

type FetchOptions = {
  query?: Record<string, string | number>;
  revalidate?: number;
};

/**
 * Jedino mesto u aplikaciji koje šalje zahteve EuroLeague API-ju.
 *
 * 1. Sklapa URL i query parametre.
 * 2. Koristi Next.js keš (`next.revalidate`), pa API ne zovemo pri svakom učitavanju.
 * 3. Proverava odgovor Zod šemom i vraća tačno tipizovane podatke.
 *
 * `server-only` garantuje da se ovaj fajl nikad ne nađe u kodu koji ide u browser.
 */
export async function euroleagueFetch<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  { query, revalidate = DEFAULT_REVALIDATE_SECONDS }: FetchOptions = {},
): Promise<z.infer<TSchema>> {
  const url = new URL(path, EUROLEAGUE_API_BASE);
  for (const [key, value] of Object.entries(query ?? {})) {
    url.searchParams.set(key, String(value));
  }

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate },
  });

  if (!res.ok) {
    throw new EuroleagueApiError(
      `EuroLeague API je vratio ${res.status}`,
      path,
      res.status,
    );
  }

  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) {
    // U logu servera se vidi tačno koje polje se ne poklapa sa šemom.
    console.error(
      `Neočekivan oblik odgovora za ${path}`,
      parsed.error.issues.slice(0, 5),
    );
    throw new EuroleagueApiError("Neočekivan oblik odgovora API-ja", path);
  }
  return parsed.data;
}

/** Live endpoints we read; each has a schema in schemas.ts. */
export type LiveEndpoint = "Header" | "Boxscore" | "PlayByPlay" | "Points";

/**
 * Fetches a live endpoint (`live.euroleague.net/api/<name>`) of one game.
 *
 * - Never cached by Next (`no-store`): the data changes every ~30 s, and a
 *   Data Cache entry would cost a Runtime Cache write each time. The caller
 *   caches its own response on the CDN instead.
 * - Returns null for the empty body the API sends before tip-off.
 * - A 429 throws with the `Retry-After` it came with, so the caller can back off.
 * - Checks the content type: the API's CDN once served XML.
 * - `timeoutMs` gives up on a request that hangs (the sync has a time budget).
 */
export async function euroleagueLiveFetch<TSchema extends z.ZodType>(
  name: LiveEndpoint,
  gameCode: number,
  schema: TSchema,
  { season = SEASON_CODE, timeoutMs }: { season?: string; timeoutMs?: number } = {},
): Promise<z.infer<TSchema> | null> {
  const path = `${name}?gamecode=${gameCode}&seasoncode=${season}`;
  const url = new URL(`${EUROLEAGUE_LIVE_API_BASE}/${name}`);
  url.searchParams.set("gamecode", String(gameCode));
  url.searchParams.set("seasoncode", season);

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
  });

  if (!res.ok) {
    throw new EuroleagueApiError(
      `EuroLeague live API je vratio ${res.status}`,
      path,
      res.status,
      res.headers.get("retry-after"),
    );
  }

  const text = await res.text();
  const type = res.headers.get("content-type");
  if (text.trim() && type && !type.includes("json")) {
    throw new EuroleagueApiError(`Neočekivan content-type: ${type}`, path, res.status);
  }

  try {
    return parseLiveBody(text, schema);
  } catch (error) {
    console.error(`Neočekivan oblik odgovora za ${path}`, error);
    throw new EuroleagueApiError("Neočekivan oblik odgovora live API-ja", path);
  }
}
