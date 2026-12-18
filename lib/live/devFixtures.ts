import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { liveHeaderSchema, parseLiveBody } from "@/lib/euroleague/schemas";
import { liveState } from "@/lib/stats/liveState";
import type { LiveScore } from "@/lib/stats/liveView";

/**
 * Dev only: `/api/live` answers from the recorded fixtures instead of the
 * database and the API, so live UI can be seen and screenshotted any day.
 *
 *   LIVE_FIXTURES="371=176/03-q2-box-ahead,372=176/04-halftime" NEXT_PUBLIC_LIVE_FIXTURES=1 npm run dev
 *
 * Each pair puts a recorded Header (fixtures/live/<game>/<moment>-header.json)
 * on a game code of this season. `NEXT_PUBLIC_LIVE_FIXTURES` makes the browser
 * poll without waiting for its clock to say "live". Ignored in production
 * builds (Vercel previews included), so it can never reach users.
 *
 * For `npm run shots` (pages game-175/177/179 in scripts/shots-pages.mjs),
 * start the dev server with LIVE_FIXTURES set to `LIVE_FIXTURES_SHOTS`.
 */
export const LIVE_FIXTURES_SHOTS =
  "175=176/03-q2-box-ahead,176=176/02-tipoff-no-clock,177=176/04-halftime," +
  "178=176/05-q4-start-clock-0000,179=176/06-after-buzzer,180=176/08-final";
export function devFixtureScores(
  env: Record<string, string | undefined> = process.env,
): LiveScore[] | null {
  if (env.NODE_ENV === "production" || !env.LIVE_FIXTURES) return null;
  return env.LIVE_FIXTURES.split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const match = /^(\d+)=(\d+)\/([\w-]+)$/.exec(pair);
      if (!match)
        throw new Error(`LIVE_FIXTURES: expected code=game/moment, got "${pair}"`);
      const [, code, game, moment] = match;
      const file = join(process.cwd(), "fixtures", "live", game, `${moment}-header.json`);
      const header = parseLiveBody(readFileSync(file, "utf8"), liveHeaderSchema);
      return { gameCode: Number(code), ...liveState(header) };
    });
}
