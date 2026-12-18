// Pure helpers for scripts/record-live.mjs: read the game state out of raw live
// API bodies and decide when the recorder stops. No I/O here, so it is tested
// (live-state.test.ts). Every reader takes the raw body as text and returns null
// on an empty or invalid body: before tip-off the live endpoints answer 200 with
// an empty body.

/** @param {string} text */
function parseJson(text) {
  if (!text || !text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * State from `live.euroleague.net/api/Header`. Scores come as strings there.
 * @param {string} text
 * @returns {{ live: boolean, quarter: string, clock: string, teamA: string, teamB: string, scoreA: number, scoreB: number } | null}
 */
export function parseHeader(text) {
  const json = parseJson(text);
  if (!json || typeof json !== "object") return null;
  return {
    live: json.Live === true,
    quarter: String(json.Quarter ?? "").trim(),
    clock: String(json.RemainingPartialTime ?? "").trim(),
    teamA: String(json.CodeTeamA ?? "").trim(),
    teamB: String(json.CodeTeamB ?? "").trim(),
    scoreA: Number(json.ScoreA ?? 0),
    scoreB: Number(json.ScoreB ?? 0),
  };
}

const PBP_PERIODS = [
  "FirstQuarter",
  "SecondQuarter",
  "ThirdQuarter",
  "ForthQuarter",
  "ExtraTime",
];

/**
 * Whether `live.euroleague.net/api/PlayByPlay` contains the "EG" (End Game) event.
 * @param {string} text
 */
export function hasEndGame(text) {
  const json = parseJson(text);
  if (!json || typeof json !== "object") return false;
  return PBP_PERIODS.some(
    (period) =>
      Array.isArray(json[period]) &&
      json[period].some((/** @type {any} */ play) => play?.PLAYTYPE === "EG"),
  );
}

/**
 * `played` from `/v2/.../games/{code}`; null when unknown.
 * @param {string} text
 * @returns {boolean | null}
 */
export function parsePlayed(text) {
  const json = parseJson(text);
  return typeof json?.played === "boolean" ? json.played : null;
}

/**
 * One log line, e.g. "live Q2 07:41  ULK 40 - 38 RED".
 * @param {ReturnType<typeof parseHeader>} header
 */
export function describeHeader(header) {
  if (!header) return "no header (pre-game or empty)";
  const status = header.live ? "live" : "not live";
  const n = Number(header.quarter);
  const quarter =
    header.quarter && Number.isInteger(n)
      ? n > 4
        ? `OT${n - 4}`
        : `Q${n}`
      : header.quarter;
  const period = [quarter, header.clock].filter(Boolean).join(" ");
  return `${status}${period ? ` ${period}` : ""}  ${header.teamA} ${header.scoreA} - ${header.scoreB} ${header.teamB}`;
}

/**
 * "20261203T174512Z": UTC time usable in a Windows file name (no colons).
 * @param {Date} date
 */
export function fileStamp(date) {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/[-:]/g, "");
}

/**
 * Tip-off time from `/v2/.../games/{code}` (`utcDate`), in ms; null when unknown.
 * @param {string} text
 * @returns {number | null}
 */
export function parseStart(text) {
  const json = parseJson(text);
  const utc = typeof json?.utcDate === "string" ? json.utcDate : null;
  if (!utc) return null;
  const ms = Date.parse(/Z|[+-]\d\d:?\d\d$/.test(utc) ? utc : `${utc}Z`);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * How long to wait before the first cycle: recording starts `leadMs` before
 * tip-off. 0 when that moment has passed (or the start is unknown).
 * @param {{ now: number, startMs: number | null, leadMs: number }} s
 */
export function waitBeforeStart(s) {
  if (s.startMs === null) return 0;
  return Math.max(0, s.startMs - s.leadMs - s.now);
}

/**
 * `max-age` from a Cache-Control header, in ms; null when absent.
 * @param {string | null | undefined} cacheControl
 */
export function maxAgeMs(cacheControl) {
  const match = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl ?? "");
  return match ? Number(match[1]) * 1000 : null;
}

/**
 * `Retry-After` (seconds or an HTTP date) in ms from `now`; null when absent.
 * @param {string | null | undefined} retryAfter
 * @param {number} now
 */
export function retryAfterMs(retryAfter, now) {
  const value = (retryAfter ?? "").trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

export const RATE_LIMIT_PAUSE_MS = 2 * 60_000;
/** A `max-age` above this is ignored: game-v2 says 7200 s, yet `played` flips within minutes. */
export const MAX_AGE_CAP_MS = 5 * 60_000;

/**
 * Delay before the next cycle, respecting the API: never shorter than the
 * interval, a response's `max-age` (no point asking again for a cached body;
 * capped at 5 min) or its `Retry-After`; a 429 pauses at least 2 min. The
 * largest wait wins.
 * @param {{
 *   intervalMs: number,
 *   now: number,
 *   responses: { status?: number, cacheControl?: string | null, retryAfter?: string | null }[],
 * }} s
 * @returns {{ delayMs: number, rateLimited: boolean }}
 */
export function politeDelay(s) {
  let delayMs = s.intervalMs;
  let rateLimited = false;
  for (const r of s.responses) {
    delayMs = Math.max(delayMs, Math.min(maxAgeMs(r.cacheControl) ?? 0, MAX_AGE_CAP_MS));
    delayMs = Math.max(delayMs, retryAfterMs(r.retryAfter, s.now) ?? 0);
    if (r.status === 429) {
      rateLimited = true;
      delayMs = Math.max(delayMs, RATE_LIMIT_PAUSE_MS);
    }
  }
  return { delayMs, rateLimited };
}

/** Slack before a late wake-up counts as a gap (slow requests, timer drift). */
export const GAP_SLACK_MS = 30_000;

/**
 * How much later than planned a sleep ended, when it is more than the slack:
 * timers do not run while the computer sleeps, so a big overshoot means it did.
 * @param {{ plannedMs: number, actualMs: number }} s
 * @returns {number | null} the overshoot in ms, or null when on time
 */
export function sleepGap(s) {
  const late = s.actualMs - s.plannedMs;
  return late > GAP_SLACK_MS ? late : null;
}

/**
 * "412 KB" / "980 B" / "1.4 MB".
 * @param {number} bytes
 */
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * What to do after a recording cycle.
 *
 * - Before the end: wait `delayMs` (from `politeDelay`).
 * - End = PBP "EG" or game-v2 `played` (Header `Live` is NOT used: it can be
 *   false at half-time). Cycles go on at the same pace until `afterEndMs`
 *   after the end, then stop.
 * - `played` already true in the first cycle: the game was over before the
 *   recording started, stop at once.
 * - At most `maxRunMs` from the start.
 *
 * @param {{
 *   now: number,
 *   startedAt: number,
 *   endedAt: number | null,
 *   overAtStart: boolean,
 *   delayMs: number,
 *   afterEndMs: number,
 *   maxRunMs: number,
 * }} s
 * @returns {{ stop: true, reason: string } | { stop: false, delayMs: number }}
 */
export function nextStep(s) {
  if (s.overAtStart) return { stop: true, reason: "game already over" };
  if (s.now - s.startedAt >= s.maxRunMs) {
    return { stop: true, reason: "max run time reached" };
  }
  if (s.endedAt === null) return { stop: false, delayMs: s.delayMs };
  const left = s.endedAt + s.afterEndMs - s.now;
  if (left <= 0) return { stop: true, reason: "time after end reached" };
  return { stop: false, delayMs: Math.min(s.delayMs, left) };
}
