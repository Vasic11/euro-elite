import { getLiveGameResponse } from "@/lib/live/scores";

// Runs on request (never prerendered at build). Caching is done by Vercel's
// CDN through the Cache-Control header, not by Next.
export const dynamic = "force-dynamic";

/**
 * GET /api/live/game/[code]: one game's score, period, clock and live box
 * score, from the EuroLeague live Header and Boxscore. The game page polls
 * this instead of /api/live. A code the database does not see live is a 404
 * without any API call (cached 30 s to 30 min, see `getLiveGameResponse`).
 * With LIVE_SCORES=off: 200 `{ off: true }`, no database, no API.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const { status, body, cacheControl } = await getLiveGameResponse(code);
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}
