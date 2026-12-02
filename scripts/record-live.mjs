// npm run live:record -- <gameCode> [--interval 60] [--season E2026] [--after-end 60]
//
// Records raw EuroLeague live API responses during a game, as fixtures for live
// development. Every body is saved byte for byte (never parsed first) to
// fixtures/live-raw/<gameCode>/<UTC stamp>-<endpoint>.json, and every call gets a
// line in index.jsonl there (status, size, timing, cache headers or error).
// Read-only: no database, no sync, no env vars. Stop rules: nextStep() in
// live-state.mjs. Ctrl+C stops cleanly.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import {
  describeHeader,
  fileStamp,
  hasEndGame,
  nextStep,
  parseHeader,
  parsePlayed,
} from "./live-state.mjs";

const MINUTE = 60_000;
const MAX_RUN_MS = 4 * 60 * MINUTE;
const POST_END_INTERVAL_MS = 5 * MINUTE;
const REQUEST_TIMEOUT_MS = 20_000;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    interval: { type: "string", default: "60" },
    season: { type: "string", default: "E2026" },
    "after-end": { type: "string", default: "60" },
  },
});

const gameCode = Number(positionals[0]);
const intervalSeconds = Number(values.interval);
const afterEndMinutes = Number(values["after-end"]);
const season = values.season;
if (
  !Number.isInteger(gameCode) ||
  gameCode <= 0 ||
  !(intervalSeconds >= 5) ||
  !(afterEndMinutes >= 0) ||
  !/^E\d{4}$/.test(season)
) {
  console.error(
    "Usage: npm run live:record -- <gameCode> [--interval 60] [--season E2026] [--after-end 60]",
  );
  process.exit(1);
}

const LIVE = "https://live.euroleague.net/api";
const live = (name) => `${LIVE}/${name}?gamecode=${gameCode}&seasoncode=${season}`;
const GAME = `https://api-live.euroleague.net/v2/competitions/E/seasons/${season}/games/${gameCode}`;

/** Endpoint name (used in the file name) → URL. */
const ENDPOINTS = {
  header: live("Header"),
  boxscore: live("Boxscore"),
  playbyplay: live("PlayByPlay"),
  points: live("Points"),
  "game-v2": GAME,
  "stats-v3": `https://api-live.euroleague.net/v3/competitions/E/seasons/${season}/games/${gameCode}/stats`,
};

const dir = join("fixtures", "live-raw", String(gameCode));
await mkdir(dir, { recursive: true });
const indexFile = join(dir, "index.jsonl");

const time = () => new Date().toISOString().slice(11, 19) + "Z";
const log = (message) => console.log(`${time()}  ${message}`);

/** Fetches one endpoint, saves the raw body, returns it as text (null on error). */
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
    Object.assign(entry, {
      file,
      status: res.status,
      bytes: body.length,
      ms: Date.now() - started,
      contentType: res.headers.get("content-type"),
      cacheControl: res.headers.get("cache-control"),
      lastModified: res.headers.get("last-modified"),
      etag: res.headers.get("etag"),
      age: res.headers.get("age"),
    });
    if (!res.ok) log(`${name}: HTTP ${res.status}`);
    return body.toString("utf8");
  } catch (error) {
    entry.error =
      error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    entry.ms = Date.now() - started;
    log(`${name}: ${entry.error}`);
    return null;
  } finally {
    await appendFile(indexFile, JSON.stringify(entry) + "\n").catch((error) =>
      log(`index.jsonl: ${error}`),
    );
  }
}

// Ctrl+C wakes the sleep below and ends the loop after the current cycle.
let stopping = false;
let wake = () => {};
process.on("SIGINT", () => {
  if (stopping) process.exit(130);
  stopping = true;
  log("Ctrl+C: stopping after this cycle (press again to quit now)");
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

const startedAt = Date.now();
let endedAt = null;
let playedCycles = 0;
let lastLive = null;
let cycles = 0;

log(
  `recording ${season} game ${gameCode} every ${intervalSeconds} s into ${dir} ` +
    `(after end: every 5 min until played, max ${afterEndMinutes} min; hard limit 4 h)`,
);

while (!stopping) {
  const stamp = fileStamp(new Date());
  const names = Object.keys(ENDPOINTS);
  const results = await Promise.allSettled(
    names.map((name) => record(name, ENDPOINTS[name], stamp)),
  );
  const body = Object.fromEntries(
    names.map((name, i) => [
      name,
      results[i].status === "fulfilled" ? results[i].value : null,
    ]),
  );
  cycles += 1;

  const header = parseHeader(body.header ?? "");
  // Header Live is only logged: it can be false at half-time, so it never ends the recording.
  if (header && lastLive !== null && header.live !== lastLive) {
    log(`Header Live ${lastLive} -> ${header.live}`);
  }
  if (header) lastLive = header.live;

  const endGame = hasEndGame(body.playbyplay ?? "");
  const played = parsePlayed(body["game-v2"] ?? "");
  if (endedAt === null && (endGame || played === true)) {
    endedAt = Date.now();
    log(
      `game over detected (${endGame ? "PBP EG" : ""}${endGame && played ? " + " : ""}${played ? "played" : ""})`,
    );
  }
  if (endedAt !== null && played === true) playedCycles += 1;

  log(
    `#${cycles} ${describeHeader(header)}  | EG ${endGame ? "yes" : "no"}, played ${played ?? "?"}`,
  );

  const step = nextStep({
    now: Date.now(),
    startedAt,
    endedAt,
    playedCycles,
    intervalMs: intervalSeconds * 1000,
    postEndIntervalMs: POST_END_INTERVAL_MS,
    afterEndMs: afterEndMinutes * MINUTE,
    maxRunMs: MAX_RUN_MS,
  });
  if (step.stop) {
    log(`stopping: ${step.reason}`);
    break;
  }
  await sleep(step.delayMs);
}

log(`done: ${cycles} cycles in ${dir}`);
