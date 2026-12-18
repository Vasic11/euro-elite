import { getLiveGameResponse } from "@/lib/live/scores";

// Runs on request (never prerendered at build). Caching is done by Vercel's
// CDN through the Cache-Control header, not by Next.
export const dynamic = "force-dynamic";

/**
 * GET /api/live/game/[code]: one game's score, period, clock and live box
 * score, from the EuroLeague live Header and Boxscore. The game page polls
 * this instead of /api/live. A code the database does not see live is a 404
 * without any API call (cached 5 min, 30 s when it tips off within 10 min).
 */
export async function GET(_request: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const { status, body, cacheControl } = await getLiveGameResponse(code);
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}
