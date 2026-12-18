import { isAuthorized, syncErrorResponse, syncResponse } from "@/lib/sync/cronRoute";
import { runSync } from "@/lib/sync/run";

// Always run, never from cache: every call is a real sync.
export const dynamic = "force-dynamic";
// Vercel Hobby allows up to 300 s; the first full sync needs well under that.
export const maxDuration = 300;

/**
 * GET /api/cron/sync: copies the EuroLeague API into the database (full sync).
 * Called by Vercel Schedules (vercel.json `evening-sync` hourly 18:05–23:05 UTC,
 * `nightly-sync` 04:00) with `Authorization: Bearer $CRON_SECRET`.
 * 200 for "ok", "partial" and "skipped" (another sync in progress), 500 if it failed.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    return syncResponse(await runSync(), startedAt, maxDuration);
  } catch (error) {
    return syncErrorResponse(error);
  }
}
