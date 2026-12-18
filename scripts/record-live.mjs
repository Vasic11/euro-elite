// npm run record:live -- --game <gameCode> [--season E2026] [--interval 60]
//   [--lead 10] [--after-end 15] [--only header,playbyplay]
//
// Records raw EuroLeague live API responses during a game, as fixtures for live
// development. Every body is saved byte for byte (never parsed first) to
// fixtures/live-raw/<gameCode>/<UTC stamp>-<endpoint>.json, and every call gets a
// line in index.jsonl there (status, size, timing, cache headers or error).
// Read-only: no database, no sync, no env vars.
//
// - Starts `--lead` minutes before tip-off (utcDate from game-v2); started
//   earlier, it waits.
// - Polls every `--interval` seconds, longer when Cache-Control max-age or
//   Retry-After ask for it; a 429 pauses at least 2 min.
// - Stops `--after-end` minutes after the end (PBP "EG" or game-v2 `played`), at
//   once if the game was already over, after 4 h, or on Ctrl+C.
// - Warns when the computer slept (a wait ended much later than planned).
// Pure rules: live-state.mjs.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import {
  describeHeader,
  fileStamp,
  formatBytes,
  hasEndGame,
  nextStep,
  parseHeader,
  parsePlayed,
  parseStart,
  politeDelay,
  sleepGap,
  waitBeforeStart,
} from "./live-state.mjs";

const MINUTE = 60_000;
const MAX_RUN_MS = 4 * 60 * MINUTE;
const REQUEST_TIMEOUT_MS = 20_000;
const USAGE =
  "Usage: npm run record:live -- --game <code> [--season E2026] [--interval 60] " +
  "[--lead 10] [--after-end 15] [--only header,playbyplay]";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: "string" },
    season: { type: "string", default: "E2026" },
    interval: { type: "string", default: "60" },
    lead: { type: "string", default: "10" },
    "after-end": { type: "string", default: "15" },
    only: { type: "string" },
  },
});

const gameCode = Number(values.game ?? positionals[0]);
const season = values.season;
const intervalSeconds = Number(values.interval);
const leadMinutes = Number(values.lead);
const afterEndMinutes = Number(values["after-end"]);

const LIVE = "https://live.euroleague.net/api";
const live = (name) => `${LIVE}/${name}?gamecode=${gameCode}&seasoncode=${season}`;
const V2 = `https://api-live.euroleague.net/v2/competitions/E/seasons/${season}/games/${gameCode}`;

/** Endpoint name (used in the file name) → URL. game-v2 is always recorded. */
const ALL_ENDPOINTS = {
  header: live("Header"),
  boxscore: live("Boxscore"),
  playbyplay: live("PlayByPlay"),
  points: live("Points"),
  "game-v2": V2,
  "stats-v3": `https://api-live.euroleague.net/v3/competitions/E/seasons/${season}/games/${gameCode}/stats`,
};
const only = values.only?.split(",").map((name) => name.trim());

if (
  !Number.isInteger(gameCode) ||
  gameCode <= 0 ||
  !(intervalSeconds >= 5) ||
  !(leadMinutes >= 0) ||
  !(afterEndMinutes >= 0) ||
  !/^E\d{4}$/.test(season) ||
  (only && !only.every((name) => name in ALL_ENDPOINTS))
) {
  console.error(USAGE);
  console.error(`Endpoints for --only: ${Object.keys(ALL_ENDPOINTS).join(", ")}`);
  process.exit(1);
}

const ENDPOINTS = only
  ? Object.fromEntries(
      Object.entries(ALL_ENDPOINTS).filter(
        ([name]) => name === "game-v2" || only.includes(name),
      ),
    )
  : ALL_ENDPOINTS;

const dir = join("fixtures", "live-raw", String(gameCode));
await mkdir(dir, { recursive: true });
const indexFile = join(dir, "index.jsonl");

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Belgrade",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const log = (message) => console.log(`${clock.format(new Date())}  ${message}`);
const minutes = (ms) => `${Math.round(ms / MINUTE)} min`;
const index = (entry) =>
  appendFile(indexFile, JSON.stringify(entry) + "\n").catch((error) =>
    log(`index.jsonl: ${error}`),
  );

/**
 * Fetches one endpoint and saves the raw body.
 * @returns {Promise<{ text: string | null, bytes: number, status?: number, cacheControl?: string | null, retryAfter?: string | null }>}
 */
async function record(name, url, stamp) {
  const started = Date.now();
  const entry = { at: new Date().toISOString(), endpoint: name, url };
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    const body = Buffer.from(await res.arrayBuffer());
    const file = `${stamp}-${name}.json`;
    await writeFile(join(dir, file), body);
    const meta = {
      status: res.status,
      cacheControl: res.headers.get("cache-control"),
      retryAfter: res.headers.get("retry-after"),
    };
    Object.assign(entry, {
      file,
      ...meta,
      bytes: body.length,
      ms: Date.now() - started,
      contentType: res.headers.get("content-type"),
      lastModified: res.headers.get("last-modified"),
      etag: res.headers.get("etag"),
      age: res.headers.get("age"),
    });
    if (!res.ok) log(`${name}: HTTP ${res.status}`);
    return { text: body.toString("utf8"), bytes: body.length, ...meta };
  } catch (error) {
    entry.error =
      error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    entry.ms = Date.now() - started;
    log(`${name}: ${entry.error}`);
    return { text: null, bytes: 0 };
  } finally {
    await index(entry);
  }
}

// Ctrl+C wakes any sleep and ends the loop after the current cycle.
let stopping = false;
let wake = () => {};
process.on("SIGINT", () => {
  if (stopping) process.exit(130);
  stopping = true;
  log("Ctrl+C: stopping (press again to quit now)");
  wake();
});
const sleep = (ms) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    wake = () => {
      clearTimeout(timer);
      resolve();
    };
  });

/** Sleeps `ms` and warns when the wake-up came much later (computer asleep). */
async function sleepChecked(ms) {
  const before = Date.now();
  await sleep(ms);
  const late = sleepGap({ plannedMs: ms, actualMs: Date.now() - before });
  if (late !== null && !stopping) {
    log(
      `WARNING: woke up ${minutes(late)} late, was the computer asleep? Data is missing.`,
    );
    await index({ at: new Date().toISOString(), gap: { plannedMs: ms, lateMs: late } });
  }
}

log(
  `game ${gameCode} (${season}) → ${dir}, endpoints: ${Object.keys(ENDPOINTS).join(", ")}`,
);

// Tip-off time from game-v2. Reused as the first cycle's game-v2 when there is
// nothing to wait for, so a short run costs no extra request.
let pending = await record("game-v2", V2, fileStamp(new Date()));
const startMs = parseStart(pending.text ?? "");
const waitMs = waitBeforeStart({
  now: Date.now(),
  startMs,
  leadMs: leadMinutes * MINUTE,
});
if (startMs === null) log("tip-off time unknown, recording now");
if (waitMs > 0) {
  const startAt = new Date(startMs - leadMinutes * MINUTE);
  log(
    `tip-off ${clock.format(new Date(startMs))}, waiting until ${clock.format(startAt)} ` +
      `(${minutes(waitMs)}); keep the computer awake. Ctrl+C to cancel.`,
  );
  pending = null;
  // Sleep in 1-min steps: after a sleep/wake the loop notices and goes on.
  while (!stopping && Date.now() < startAt.getTime()) {
    await sleepChecked(Math.min(MINUTE, startAt.getTime() - Date.now()));
  }
}

const startedAt = Date.now();
let endedAt = null;
let lastLive = null;
let cycles = 0;

if (!stopping) {
  log(
    `recording every ${intervalSeconds} s, stops ${afterEndMinutes} min after the end (max 4 h)`,
  );
}

while (!stopping) {
  const stamp = fileStamp(new Date());
  const names = Object.keys(ENDPOINTS).filter((name) => !(pending && name === "game-v2"));
  const fetched = await Promise.all(
    names.map((name) => record(name, ENDPOINTS[name], stamp)),
  );
  const res = Object.fromEntries(names.map((name, i) => [name, fetched[i]]));
  if (pending) res["game-v2"] = pending;
  pending = null;
  cycles += 1;

  const header = parseHeader(res.header?.text ?? "");
  // Header Live is only logged: it can be false at half-time, so it never ends the recording.
  if (header && lastLive !== null && header.live !== lastLive) {
    log(`Header Live ${lastLive} -> ${header.live}`);
  }
  if (header) lastLive = header.live;

  const endGame = hasEndGame(res.playbyplay?.text ?? "");
  const played = parsePlayed(res["game-v2"]?.text ?? "");
  const overAtStart = cycles === 1 && played === true;
  if (endedAt === null && (endGame || played === true)) {
    endedAt = Date.now();
    if (!overAtStart) log(`game over detected (${endGame ? "PBP EG" : "played"})`);
  }

  const bytes = Object.values(res).reduce((sum, r) => sum + r.bytes, 0);
  const state = res.header ? describeHeader(header) : "";
  log(
    `#${cycles}  ${state}  ${formatBytes(bytes)}  (EG ${endGame ? "yes" : "no"}, played ${played ?? "?"})`,
  );

  const polite = politeDelay({
    intervalMs: intervalSeconds * 1000,
    now: Date.now(),
    // game-v2's max-age=7200 is the CDN's, not how often `played` changes.
    responses: Object.entries(res).map(([name, r]) =>
      name === "game-v2" ? { ...r, cacheControl: null } : r,
    ),
  });
  if (polite.rateLimited) log(`HTTP 429: pausing ${minutes(polite.delayMs)}`);

  const step = nextStep({
    now: Date.now(),
    startedAt,
    endedAt,
    overAtStart,
    delayMs: polite.delayMs,
    afterEndMs: afterEndMinutes * MINUTE,
    maxRunMs: MAX_RUN_MS,
  });
  if (step.stop) {
    log(`stopping: ${step.reason}`);
    break;
  }
  await sleepChecked(step.delayMs);
}

log(`done: ${cycles} cycles in ${dir}`);
