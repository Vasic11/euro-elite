import { timingSafeEqual } from "node:crypto";

import { after } from "next/server";

import { runSync, type SyncResult } from "@/lib/sync/run";
import { isWarmingEnabled, warmPaths } from "@/lib/sync/warm";
import { warmPages } from "@/lib/sync/warmPages";

// Always run, never from cache: every call is a real sync.
export const dynamic = "force-dynamic";
// Vercel Hobby allows up to 300 s; the first full sync needs well under that.
export const maxDuration = 300;

/** Warming stops starting requests this long before maxDuration runs out. */
const WARM_SAFETY_MS = 20_000;

type WarmState = "scheduled" | "off" | "skipped";

/**
 * Warms pages after the response, when Next has applied the sync's
 * revalidateTag (it does so only once the handler returns). Production only:
 * locally there is no ISR, and Preview sits behind Deployment Protection.
 * WARM_PAGES=off turns it off (takes effect after a Redeploy on Vercel).
 */
function scheduleWarming(result: SyncResult, startedAt: number): WarmState {
  if (!isWarmingEnabled(process.env.WARM_PAGES)) return "off";
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!result.cacheInvalidated || process.env.VERCEL_ENV !== "production" || !host) {
    return "skipped";
  }
  const deadline = startedAt + maxDuration * 1000 - WARM_SAFETY_MS;
  after(() =>
    warmPages(`https://${host}`, warmPaths(result.touched), { deadline }).catch(
      (error: unknown) => console.error("[warm] failed", error),
    ),
  );
  return "scheduled";
}

/**
 * Constant-time comparison: a plain `===` returns faster the earlier the
 * strings differ, which in theory lets an attacker guess the secret byte by byte.
 */
function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // not configured: refuse everyone
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * GET /api/cron/sync: copies the EuroLeague API into the database.
 * Called by Vercel Schedules (vercel.json, `requestMethod: "GET"`) with `Authorization: Bearer $CRON_SECRET`.
 * 200 for "ok" and "partial" (some box scores skipped, retried next run),
 * 500 if the sync failed.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const result = await runSync();
  const warm = scheduleWarming(result, startedAt);
  return Response.json(
    { ok: result.status !== "failed", ...result, warm },
    { status: result.status === "failed" ? 500 : 200 },
  );
}
