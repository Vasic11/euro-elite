import "server-only";

import { cache } from "react";

import { getCompactSeasonFromDb } from "@/lib/db/queries";

import { expandSeason } from "./seasonCache";

/**
 * The season data every page is built from. The cache entry is compact
 * (`seasonCache.ts`); React's `cache` keeps the expanded data for one render,
 * so all components on a page share one read of the entry and one expansion.
 */
export const getSeason = cache(async () => expandSeason(await getCompactSeasonFromDb()));
