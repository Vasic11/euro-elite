/**
 * npm run shots: opens the pages from shots-pages.mjs in headless Chromium at
 * every width and theme, saves full-page screenshots to
 * screenshots/<width>-<theme>/<name>.png (plus <name>.top.png, only the first
 * screen: a long phone page shrinks to unreadable as one image) and checks each page for horizontal
 * overflow, console/page errors, failed same-origin requests, broken images,
 * blurry player photos (file narrower than drawn width x DPR) and an
 * unexpected HTTP status. Summary in the console, every run in
 * screenshots/report.json; exit 1 when anything is wrong, 2 when the server
 * is not reachable or the flags are wrong.
 *
 *   npm run dev                                  (in another terminal)
 *   npm run shots
 *   npm run shots -- --page /players/012597 --width 390
 *   npm run shots -- --page / --time 2026-12-10T20:30:00Z   (browser clock)
 *
 * Contexts use reducedMotion "reduce" so nothing is captured mid-animation;
 * touch gestures and real motion still need a real phone.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import {
  DEFAULT_DAY,
  USAGE,
  pageUrl,
  parseArgs,
  photoShortfall,
  selectRuns,
  summarizeError,
} from "./shots-pages.mjs";

const OUT_DIR = "screenshots";
const CONCURRENCY = 3;
const NAV_TIMEOUT = 60_000; // dev server compiles a route on its first hit
// The Next dev indicator / error badge would sit in every screenshot.
const HIDE_DEV_UI = "nextjs-portal { display: none !important; }";

let args;
try {
  args = parseArgs(process.argv.slice(2), process.env);
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
if (args.help) {
  console.log(USAGE);
  process.exit(0);
}

const runs = selectRuns(args);
if (runs.length === 0) {
  console.error(
    `No page matches ${args.pages.join(", ")}. Pages are listed in scripts/shots-pages.mjs.`,
  );
  process.exit(2);
}

try {
  await fetch(args.base, {
    redirect: "manual",
    signal: AbortSignal.timeout(NAV_TIMEOUT),
  });
} catch {
  console.error(
    `Server not reachable at ${args.base}. Start it with \`npm run dev\` (or pass --base).`,
  );
  process.exit(2);
}

const browser = await chromium.launch();
const started = Date.now();
const results = [];

try {
  const defaultDay = runs.some((r) => r.page.path.includes(DEFAULT_DAY))
    ? await readDefaultDay()
    : undefined;

  // One context per width × theme; pages inside it run CONCURRENCY at a time.
  const groups = new Map();
  for (const run of runs) {
    const key = `${run.viewport.width}-${run.theme}`;
    if (!groups.has(key)) groups.set(key, { ...run, pages: [] });
    groups.get(key).pages.push(run.page);
  }

  for (const [key, group] of groups) {
    const dir = join(OUT_DIR, key);
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const context = await browser.newContext({
      viewport: { width: group.viewport.width, height: group.viewport.height },
      isMobile: group.viewport.mobile,
      hasTouch: group.viewport.mobile,
      deviceScaleFactor: args.dpr ?? (group.viewport.mobile ? 2 : 1),
      colorScheme: group.theme,
      reducedMotion: "reduce",
    });
    if (args.time != null) await context.clock.setFixedTime(args.time);
    const queue = [...group.pages];
    const worker = async () => {
      for (let page = queue.shift(); page; page = queue.shift()) {
        if (page.path.includes(DEFAULT_DAY) && !defaultDay) {
          results.push({
            key,
            page: page.name,
            url: page.path,
            problems: ["no default day found on /games"],
          });
          continue;
        }
        const result = await capture(
          context,
          page,
          join(dir, `${page.name}.png`),
          defaultDay,
        );
        results.push({ key, ...result });
        process.stdout.write(result.problems.length ? "x" : ".");
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await context.close();
    process.stdout.write(` ${key}\n`);
  }
} finally {
  await browser.close();
}

await mkdir(OUT_DIR, { recursive: true });
await writeFile(
  join(OUT_DIR, "report.json"),
  JSON.stringify(
    { base: args.base, createdAt: new Date().toISOString(), results },
    null,
    2,
  ),
);

const failed = results.filter((r) => r.problems.length);
console.log(
  `\n${results.length} screenshots in ${OUT_DIR}/ (${Math.round((Date.now() - started) / 1000)} s), ${failed.length} with problems.`,
);
for (const r of failed) {
  console.log(`\n✗ ${r.key}  ${r.page}  ${r.url}`);
  for (const p of r.problems) console.log(`    ${p}`);
}
console.log(`\nFull report: ${OUT_DIR}/report.json`);
process.exit(failed.length ? 1 : 0);

/** The "By date" link on /games points to the default game day. */
async function readDefaultDay() {
  const page = await browser.newPage();
  try {
    await page.goto(`${args.base}/games`, { timeout: NAV_TIMEOUT });
    const href = await page
      .locator('a[href^="/games/date/"]')
      .first()
      .getAttribute("href", { timeout: 5_000 })
      .catch(() => null);
    return href?.split("/").pop();
  } finally {
    await page.close();
  }
}

async function capture(context, entry, file, defaultDay) {
  const url = pageUrl(args.base, entry, defaultDay);
  const origin = new URL(args.base).origin;
  const problems = [];
  const page = await context.newPage();
  page.on("console", (msg) => {
    // "Failed to load resource" repeats what the response listener and the
    // status / broken image checks already report (and fires for the 404 page itself).
    if (msg.type() === "error" && !msg.text().startsWith("Failed to load resource")) {
      problems.push(`console error: ${summarizeError(msg.text())}`);
    }
  });
  page.on("pageerror", (error) =>
    problems.push(`page error: ${summarizeError(error.message)}`),
  );
  page.on("response", (res) => {
    const req = res.request();
    if (
      res.status() >= 400 &&
      req.resourceType() !== "document" &&
      res.url().startsWith(origin)
    ) {
      problems.push(`HTTP ${res.status()} for ${res.url().slice(origin.length)}`);
    }
  });

  let status = null;
  let overflow = null;
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout: NAV_TIMEOUT });
    status = response?.status() ?? null;
    const expected = entry.status ?? 200;
    if (status !== expected) problems.push(`HTTP status ${status}, expected ${expected}`);

    await page.addStyleTag({ content: HIDE_DEV_UI });
    await page.evaluate(() => document.fonts.ready);
    await loadLazyImages(page);
    await page.waitForTimeout(400); // page-enter fade in app/template.tsx ignores reduced motion

    overflow = await page.evaluate(findOverflow);
    if (overflow.scrollWidth > overflow.clientWidth) {
      problems.push(
        `horizontal overflow: scrollWidth ${overflow.scrollWidth} > clientWidth ${overflow.clientWidth}` +
          (overflow.culprits.length ? ` (widest: ${overflow.culprits.join(", ")})` : ""),
      );
    }

    // Inside cards: a table cell whose content is wider than the cell (a
    // number running into the next column, a cut header). The page itself
    // does not widen, so findOverflow would miss it.
    const cells = await page.evaluate(findCellOverflow);
    for (const cell of cells) problems.push(`cell overflow: ${cell}`);

    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((img) => img.complete && img.naturalWidth === 0 && img.currentSrc)
        .map((img) => img.currentSrc),
    );
    for (const src of broken) problems.push(`broken image: ${src.slice(0, 200)}`);

    // Player photos (`data-player-photo` in PlayerImage) whose file is
    // narrower than they are drawn x DPR: a `sizes` that asks too little.
    const photos = await page.evaluate(() =>
      [...document.querySelectorAll("img[data-player-photo]")].map((img) => {
        const rect = img.getBoundingClientRect();
        return {
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          boxWidth: rect.width,
          boxHeight: rect.height,
          dpr: window.devicePixelRatio,
          src: img.currentSrc,
        };
      }),
    );
    const blurry = new Set(photos.map(photoShortfall).filter(Boolean));
    for (const message of blurry) problems.push(message);

    await page.screenshot({ path: file, fullPage: true });
    await page.screenshot({ path: file.replace(/\.png$/, ".top.png") });
  } catch (error) {
    problems.push(`failed: ${error.message.split("\n")[0]}`);
  } finally {
    await page.close();
  }
  return { page: entry.name, url, status, file, overflow, problems };
}

/** Scroll down in steps so loading="lazy" images start, wait for them, back to top. */
async function loadLazyImages(page) {
  await page.evaluate(async () => {
    const step = window.innerHeight;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    const pending = [...document.images].filter((img) => !img.complete);
    await Promise.race([
      // decode() settles when the image loaded (resolve) or failed (reject)
      Promise.all(pending.map((img) => img.decode().catch(() => {}))),
      new Promise((r) => setTimeout(r, 8_000)),
    ]);
    window.scrollTo(0, 0);
  });
}

/**
 * Runs in the page: table cells whose content sticks out of the cell, up to
 * 5. Skipped: tables inside a sideways scroller (they scroll by design),
 * hidden cells, and text cut on purpose with "…" (text-overflow: ellipsis
 * clips inside its own box, so it never widens the cell).
 */
function findCellOverflow() {
  const scrolls = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX === "auto") return true;
    }
    return false;
  };
  const out = [];
  for (const table of document.querySelectorAll("table")) {
    if (!table.offsetParent || scrolls(table)) continue;
    for (const cell of table.querySelectorAll("th, td")) {
      if (!cell.offsetParent) continue;
      const over = cell.scrollWidth - cell.clientWidth;
      if (over > 1) {
        const text = cell.textContent.trim().replace(/\s+/g, " ").slice(0, 24);
        out.push(
          `"${text}" +${over}px in "${table.caption?.textContent.trim().slice(0, 40) ?? "table"}"`,
        );
      }
      if (out.length >= 5) return out;
    }
  }
  return out;
}

/**
 * Runs in the page: document widths plus up to 3 elements that stick out past
 * the viewport and are not inside a scroll/clip container (those are fine).
 */
function findOverflow() {
  const root = document.documentElement;
  const limit = root.clientWidth;
  const clipped = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX !== "visible") return true;
    }
    return false;
  };
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls =
      typeof el.className === "string" && el.className
        ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".")
        : "";
    return `${el.tagName.toLowerCase()}${id}${cls} (right ${Math.round(el.getBoundingClientRect().right)})`;
  };
  const culprits = [];
  if (root.scrollWidth > limit) {
    for (const el of document.body.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.right > limit + 1 && !clipped(el)) culprits.push(el);
    }
  }
  // Deepest first: drop an element when one of its descendants is also listed.
  const leaves = culprits.filter(
    (el) => !culprits.some((o) => o !== el && el.contains(o)),
  );
  leaves.sort(
    (a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right,
  );
  return {
    scrollWidth: root.scrollWidth,
    clientWidth: limit,
    culprits: leaves.slice(0, 3).map(describe),
  };
}
