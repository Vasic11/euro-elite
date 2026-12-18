import "server-only";

import { timingSafeEqual } from "node:crypto";

import { after } from "next/server";

import { describeError } from "@/lib/db/errors";

import { recordWarming, type SyncResult, type SyncSkipped } from "./run";
import { isWarmingEnabled, warmColumns, warmPaths } from "./warm";
import { warmPages } from "./warmPages";

/** Warming stops starting requests this long before maxDuration runs out. */
const WARM_SAFETY_MS = 20_000;

type WarmState = "scheduled" | "off" | "skipped";

/**
 * Constant-time comparison: a plain `===` returns faster the earlier the
 * strings differ, which in theory lets an attacker guess the secret byte by byte.
 */
export function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // not configured: refuse everyone
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Warms pages after the response, when Next has applied the sync's
 * revalidateTag (it does so only once the handler returns), then stores the
 * result on the run's `sync_runs` row. Production only: locally there is no
 * ISR, and Preview sits behind Deployment Protection.
 * WARM_PAGES=off turns it off (takes effect after a Redeploy on Vercel).
 */
function scheduleWarming(
  result: SyncResult,
  startedAt: number,
  maxDurationS: number,
): WarmState {
  if (!isWarmingEnabled(process.env.WARM_PAGES)) return "off";
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!result.cacheInvalidated || process.env.VERCEL_ENV !== "production" || !host) {
    return "skipped";
  }
  const deadline = startedAt + maxDurationS * 1000 - WARM_SAFETY_MS;
  after(async () => {
    try {
      const warm = await warmPages(`https://${host}`, warmPaths(result.touched), {
        deadline,
      });
      await recordWarming(result.runId, warmColumns(warm));
    } catch (error) {
      console.error("[warm] failed", describeError(error));
    }
  });
  return "scheduled";
}

/**
 * The response of a cron route: 200 for "ok", "partial" (some box scores
 * skipped, retried next run) and "skipped", 500 if the sync failed.
 */
export function syncResponse(
  result: SyncResult | SyncSkipped,
  startedAt: number,
  maxDurationS: number,
): Response {
  if (result.status === "skipped") return Response.json({ ok: true, ...result });
  const warm = scheduleWarming(result, startedAt, maxDurationS);
  return Response.json(
    { ok: result.status !== "failed", ...result, warm },
    { status: result.status === "failed" ? 500 : 200 },
  );
}

/** A sync that threw before it could record a run (e.g. the API was down). */
export function syncErrorResponse(error: unknown): Response {
  const message = describeError(error);
  console.error("Sync failed", message);
  return Response.json({ ok: false, status: "failed", error: message }, { status: 500 });
}
