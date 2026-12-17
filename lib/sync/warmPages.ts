import "server-only";

import { mapLimit } from "@/lib/euroleague/mapLimit";

import { warmLogLine, type WarmPath } from "./warm";

/** Requests in flight at once: the regenerations they start run in parallel too. */
const CONCURRENCY = 3;
const REQUEST_TIMEOUT_MS = 10_000;
const POLL_INTERVAL_MS = 1_000;
const POLL_ATTEMPTS = 15;

/** Pages whose render refills a shared cache entry (season, mvp): warmed first, one at a time. */
const GATE_PATHS = ["/", "/mvp"];

export type WarmResult = {
  warmed: WarmPath[];
  failed: number;
  skipped: number;
  /** false when `/` never showed the invalidation within the polling window. */
  gateOpened: boolean;
  ms: number;
};

type Hit = { ok: boolean; cache: string | null };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One GET through Vercel's CDN, the way a visitor would ask. The body is not
 * needed: `x-vercel-cache` says whether the page was stale (STALE starts a
 * regeneration in the background) or fresh.
 */
async function request(baseUrl: string, path: string): Promise<Hit> {
  try {
    const res = await fetch(new URL(path, baseUrl), {
      cache: "no-store",
      headers: { "user-agent": "euro-elite-warm" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    await res.body?.cancel();
    return { ok: res.ok, cache: res.headers.get("x-vercel-cache") };
  } catch {
    return { ok: false, cache: null };
  }
}

/** Repeats `path` until `done` says so or the attempts run out; returns the last answer. */
async function poll(
  baseUrl: string,
  path: string,
  done: (hit: Hit) => boolean,
): Promise<{ hit: Hit; done: boolean }> {
  let hit: Hit = { ok: false, cache: null };
  for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt++) {
    if (attempt > 0) await sleep(POLL_INTERVAL_MS);
    hit = await request(baseUrl, path);
    if (done(hit)) return { hit, done: true };
  }
  return { hit, done: false };
}

/** No header means no Vercel CDN in front (local `next start`): nothing to wait for. */
const isInvalidated = (hit: Hit) =>
  !hit.cache || hit.cache === "STALE" || hit.cache === "MISS";
const isFresh = (hit: Hit) => hit.ok && hit.cache !== "STALE";

/**
 * Warms pages after a sync, run from `after()` in the cron route.
 *
 * Next applies the sync's `revalidateTag` only once the route has answered,
 * so first wait until `/` comes back STALE (the invalidation is live and that
 * request started its regeneration), then until it is fresh again: by then
 * the season entry is refilled, so the other regenerations read it instead of
 * all reloading it from Neon at once. `/mvp` does the same for the mvp entry.
 * Every other page is requested once, a few at a time; its STALE answer starts
 * its regeneration, which a visitor would otherwise wait for.
 */
export async function warmPages(
  baseUrl: string,
  paths: WarmPath[],
  options: { deadline: number },
): Promise<WarmResult> {
  const started = Date.now();
  const warmed: WarmPath[] = [];
  let failed = 0;
  let skipped = 0;

  const gate = await poll(baseUrl, "/", isInvalidated);
  const gated = paths.filter((p) => GATE_PATHS.includes(p.path));
  for (const page of gated) {
    const fresh = await poll(baseUrl, page.path, isFresh);
    if (fresh.done) warmed.push(page);
    else failed++;
  }

  const rest = paths.filter((p) => !GATE_PATHS.includes(p.path));
  await mapLimit(rest, CONCURRENCY, async (page) => {
    // Leave time for the function to finish inside maxDuration.
    if (Date.now() > options.deadline) {
      skipped++;
      return;
    }
    const hit = await request(baseUrl, page.path);
    if (hit.ok) warmed.push(page);
    else failed++;
  });

  const result: WarmResult = {
    warmed,
    failed,
    skipped,
    gateOpened: gate.done,
    ms: Date.now() - started,
  };
  console.log(warmLogLine(result));
  return result;
}
