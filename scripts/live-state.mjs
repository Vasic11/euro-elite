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
  const period = [header.quarter, header.clock].filter(Boolean).join(" ");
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
 * What to do after a recording cycle.
 *
 * - Before the end: wait `intervalMs`.
 * - End = PBP "EG" or game-v2 `played` (Header `Live` is NOT used: it can be
 *   false at half-time). From then on cycles run every `postEndIntervalMs` until
 *   `played` is true, then one more cycle and stop.
 * - At most `afterEndMs` after the end, and at most `maxRunMs` from the start.
 *
 * @param {{
 *   now: number,
 *   startedAt: number,
 *   endedAt: number | null,
 *   playedCycles: number,
 *   intervalMs: number,
 *   postEndIntervalMs: number,
 *   afterEndMs: number,
 *   maxRunMs: number,
 * }} s `playedCycles`: cycles since the end in which game-v2 had `played: true`.
 * @returns {{ stop: true, reason: string } | { stop: false, delayMs: number }}
 */
export function nextStep(s) {
  if (s.now - s.startedAt >= s.maxRunMs) {
    return { stop: true, reason: "max run time reached" };
  }
  if (s.endedAt === null) return { stop: false, delayMs: s.intervalMs };
  if (s.playedCycles >= 2) {
    return { stop: true, reason: "played confirmed, extra cycle recorded" };
  }
  const left = s.endedAt + s.afterEndMs - s.now;
  if (left <= 0) return { stop: true, reason: "time after end reached" };
  return { stop: false, delayMs: Math.min(s.postEndIntervalMs, left) };
}
