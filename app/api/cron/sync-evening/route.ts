import { isAuthorized, syncErrorResponse, syncResponse } from "@/lib/sync/cronRoute";
import { runEveningSync } from "@/lib/sync/run";

// Always run, never from cache: every call is a real sync.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET /api/cron/sync-evening: the light sync every 15 min, 18:00–23:00 UTC
 * (vercel.json `evening-live-sync`), so a result is on the site ~15–25 min
 * after the buzzer. Without a game in progress or just ended it stops after
 * one API request, with no database query (`skipped: "no-games"`).
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    return syncResponse(await runEveningSync(), startedAt, maxDuration);
  } catch (error) {
    return syncErrorResponse(error);
  }
}
