import { getLiveResponse } from "@/lib/live/scores";

// Runs on request (never prerendered at build). Caching is done by Vercel's
// CDN through the Cache-Control header, not by Next.
export const dynamic = "force-dynamic";

/**
 * GET /api/live: score, period and clock of every game live now, read from
 * the EuroLeague live Header. No parameters, so the whole site shares one CDN
 * entry; each page picks its own games from `games`. Which games are live
 * comes from the database (`isLiveAt`), never from the request, so no request
 * can make the server call the API for an arbitrary game. With
 * LIVE_SCORES=off: `{ games: [], off: true }`, no database, no API.
 */
export async function GET() {
  const { body, cacheControl } = await getLiveResponse();
  return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}
