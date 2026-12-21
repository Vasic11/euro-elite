/**
 * Pure part of `npm run shots` (scripts/screenshots.mjs): which pages, widths
 * and themes to capture, and how CLI flags narrow that down. No browser here,
 * so it is tested in shots-pages.test.ts.
 */

/** Placeholder in a path, replaced by the default game day read from /games. */
export const DEFAULT_DAY = ":default";

/**
 * Pages to capture. `name` is the file name (screenshots/<width>-<theme>/<name>.png),
 * `hash` opens a tab, `status` is the expected HTTP status (default 200).
 * Add a page here and it is checked at every width and theme.
 */
export const PAGES = [
  { name: "home", path: "/" },
  { name: "games", path: "/games" },
  { name: "games-date", path: `/games/date/${DEFAULT_DAY}` },
  { name: "games-team-par", path: "/games/team/par" },
  { name: "game-144", path: "/games/144" },
  { name: "game-144-box", path: "/games/144", hash: "box" },
  { name: "game-144-stats", path: "/games/144", hash: "stats" },
  // A scheduled game (last regular round, unplayed the longest): Preview + "Previous".
  { name: "game-371", path: "/games/371" },
  // Live states (round 18): with LIVE_FIXTURES_SHOTS from lib/live/devFixtures.ts
  // they show Q2 with a clock, half-time and full time; without it, played games.
  // 176 is the recorded game itself (Header ahead of the box score: 52:69), so
  // its live box score gets the page's own names and photos.
  { name: "games-round-18", path: "/games/round/18" },
  { name: "game-175", path: "/games/175" },
  { name: "game-175-box", path: "/games/175", hash: "box" },
  { name: "game-176", path: "/games/176" },
  { name: "game-176-box", path: "/games/176", hash: "box" },
  { name: "game-177", path: "/games/177" },
  { name: "game-179", path: "/games/179" },
  { name: "players", path: "/players" },
  // Opened from Leaders: sorted by points, season totals.
  { name: "players-pts-totals", path: "/players?sort=pts&mode=totals" },
  { name: "player-012597", path: "/players/012597" },
  { name: "player-012597-log", path: "/players/012597", hash: "log" },
  { name: "player-012597-stats", path: "/players/012597", hash: "stats" },
  { name: "player-012597-info", path: "/players/012597", hash: "info" },
  // Header photo checked for sharpness (was drawn wider than the file).
  { name: "player-013369", path: "/players/013369" },
  { name: "teams", path: "/teams" },
  { name: "team-par", path: "/teams/par" },
  { name: "team-par-roster", path: "/teams/par", hash: "roster" },
  { name: "team-par-games", path: "/teams/par", hash: "games" },
  { name: "team-par-stats", path: "/teams/par", hash: "stats" },
  { name: "team-par-standings", path: "/teams/par", hash: "standings" },
  // A second club: other colors (Efes blue band), a departure this season.
  { name: "team-ist", path: "/teams/ist" },
  { name: "team-ist-roster", path: "/teams/ist", hash: "roster" },
  { name: "team-ist-games", path: "/teams/ist", hash: "games" },
  { name: "team-ist-stats", path: "/teams/ist", hash: "stats" },
  { name: "team-ist-standings", path: "/teams/ist", hash: "standings" },
  { name: "standings", path: "/standings" },
  // The "View" menu (state in the query).
  { name: "standings-gb", path: "/standings?view=gb" },
  { name: "standings-calendar", path: "/standings?view=calendar" },
  { name: "standings-margins", path: "/standings?view=margins" },
  { name: "standings-streaks", path: "/standings?view=streaks" },
  { name: "mvp", path: "/mvp" },
  // Phone: the Season list (the home page's "Full race" link).
  { name: "mvp-season", path: "/mvp", hash: "season" },
  // A month without games: the small "Starts with round" card.
  { name: "mvp-future", path: "/mvp/2027-01" },
  { name: "stats", path: "/stats" },
  // A shooting category: made–attempted next to the percentage.
  { name: "stats-3p", path: "/stats?cat=3p" },
  { name: "stats-3p-totals", path: "/stats?cat=3p&mode=totals" },
  { name: "more", path: "/more" },
  { name: "not-found", path: "/this-page-does-not-exist", status: 404 },
];

/** Phone widths get touch + mobile viewport (like a real phone), desktop does not. */
export const WIDTHS = [
  { width: 320, height: 640, mobile: true },
  { width: 390, height: 844, mobile: true },
  // Small laptop / tablet landscape: the lg layout before xl kicks in.
  { width: 1024, height: 768, mobile: false },
  { width: 1280, height: 900, mobile: false },
  { width: 1920, height: 1080, mobile: false },
];

export const THEMES = ["light", "dark"];

export const DPRS = [1, 2, 3];

export const DEFAULT_BASE = "http://localhost:3000";

const USAGE = `Usage: npm run shots -- [--page <path|name>] [--width <px>[,<px>]] [--theme light|dark] [--dpr 1|2|3] [--time <ISO>] [--base <url>]
  --page   repeatable; a path matches all its tabs and ?query variants (/players/012597), a name only one (player-012597-log)
  --width  repeatable or comma list, one of ${WIDTHS.map((w) => w.width).join(", ")}
  --theme  light or dark (default: both)
  --dpr    device pixel ratio for every width (default: 2 on phones, 1 on desktop)
  --time   the browser's clock (Date only, timers run normally), e.g. 2026-12-10T20:30:00Z
           to see a past evening's games as live with LIVE_FIXTURES
  --base   server URL (default: BASE_URL env or ${DEFAULT_BASE})`;

/**
 * Parses CLI flags. Returns `{ pages, widths, themes, base, dpr, time, help }` (empty
 * arrays = no filter, `dpr` null = per width, `time` null = real clock, else ms)
 * or throws an Error with a readable message.
 */
export function parseArgs(argv, env = {}) {
  const out = {
    pages: [],
    widths: [],
    themes: [],
    base: env.BASE_URL || DEFAULT_BASE,
    dpr: null,
    time: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      out.help = true;
      continue;
    }
    const [flag, inline] = arg.split(/=(.*)/s, 2);
    const value = inline ?? argv[++i];
    if (!["--page", "--width", "--theme", "--dpr", "--time", "--base"].includes(flag)) {
      throw new Error(`Unknown argument "${arg}".\n${USAGE}`);
    }
    if (value === undefined || value.startsWith("--")) {
      throw new Error(`${flag} needs a value.\n${USAGE}`);
    }
    if (flag === "--page") out.pages.push(value);
    if (flag === "--base") out.base = value.replace(/\/+$/, "");
    if (flag === "--time") {
      const time = Date.parse(value);
      if (Number.isNaN(time)) throw new Error(`Unknown time "${value}" (ISO 8601).`);
      out.time = time;
    }
    if (flag === "--dpr") {
      if (!DPRS.includes(Number(value)))
        throw new Error(`Unknown dpr "${value}" (${DPRS.join(", ")}).`);
      out.dpr = Number(value);
    }
    if (flag === "--theme") {
      if (!THEMES.includes(value))
        throw new Error(`Unknown theme "${value}" (light or dark).`);
      out.themes.push(value);
    }
    if (flag === "--width") {
      for (const part of value.split(",")) {
        const width = Number(part.trim());
        if (!WIDTHS.some((w) => w.width === width)) {
          throw new Error(
            `Unknown width "${part}" (one of ${WIDTHS.map((w) => w.width).join(", ")}).`,
          );
        }
        out.widths.push(width);
      }
    }
  }
  return out;
}

export { USAGE };

/** Does a `--page` filter pick this page? Path (with or without #hash) or name. */
export function pageMatches(page, filter) {
  if (filter === page.name) return true;
  const [path, hash] = filter.split("#");
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
  // Without a query, a path also picks its query variants (/standings?view=gb).
  const pagePath = normalized.includes("?") ? page.path : page.path.split("?")[0];
  if (normalized !== pagePath) return false;
  return hash === undefined || hash === (page.hash ?? "");
}

/**
 * Every page × width × theme run the filters allow, grouped width → theme → page.
 * @param {{ pages?: string[], widths?: number[], themes?: string[] }} [filters]
 */
export function selectRuns({ pages = [], widths = [], themes = [] } = {}) {
  const chosenPages = pages.length
    ? PAGES.filter((p) => pages.some((f) => pageMatches(p, f)))
    : PAGES;
  const chosenWidths = widths.length
    ? WIDTHS.filter((w) => widths.includes(w.width))
    : WIDTHS;
  const chosenThemes = themes.length ? THEMES.filter((t) => themes.includes(t)) : THEMES;
  const runs = [];
  for (const viewport of chosenWidths) {
    for (const theme of chosenThemes) {
      for (const page of chosenPages) runs.push({ page, viewport, theme });
    }
  }
  return runs;
}

/**
 * Shortens a console/page error for the report: the first line, plus the
 * `+`/`-` lines of a React hydration diff (they say which attribute or text
 * differs; the advice text in between does not).
 */
export function summarizeError(text, maxDiffLines = 8) {
  const lines = text.split("\n");
  const first = lines[0].trim().slice(0, 240);
  const diff = lines
    // diff lines are "+   attr=…" (sign, then indentation); advice bullets are "- Text"
    .filter((l) => /^[+-]\s{2,}\S/.test(l))
    .map((l) =>
      l
        .replace(/^([+-])\s+/, "$1 ")
        .trimEnd()
        .slice(0, 160),
    )
    .filter((l, i, all) => all.indexOf(l) === i) // the same attribute often differs on many elements
    .slice(0, maxDiffLines);
  return diff.length ? `${first}\n      ${diff.join("\n      ")}` : first;
}

/** URL for a page, with the default day filled in (hash appended for tabs). */
export function pageUrl(base, page, defaultDay) {
  const path = page.path.replace(DEFAULT_DAY, defaultDay ?? "");
  return `${base}${path}${page.hash ? `#${page.hash}` : ""}`;
}

/** Width of the original player photos on the CDN: a larger file does not exist. */
export const PHOTO_ORIGINAL_WIDTH = 750;

/**
 * Width of the file a photo actually loaded: the `width` the loader put in
 * `currentSrc` (lib/images/cdnLoader.ts). Not `img.naturalWidth`: with a
 * `srcset` of w descriptors the browser divides that by the chosen density,
 * so a 384w file on a 2x screen reports 192. Null without a `width` (the
 * original file, or another host).
 */
export function loadedWidth(currentSrc) {
  try {
    const width = Number(new URL(currentSrc).searchParams.get("width"));
    return width > 0 ? width : null;
  } catch {
    return null;
  }
}

/**
 * Is a player photo blurry? With `object-cover` the image is drawn at
 * max(box width, box height x aspect ratio) CSS px (the box from
 * getBoundingClientRect, so a CSS scale counts too); a sharp photo needs a
 * file at least that wide x DPR. 3% tolerance for rounding; a file already at
 * the original width cannot get sharper. `naturalWidth/Height` only give the
 * aspect ratio. Returns a message or null.
 */
export function photoShortfall({
  src = "",
  naturalWidth,
  naturalHeight,
  boxWidth,
  boxHeight,
  dpr,
}) {
  const file = loadedWidth(src);
  if (!file || !naturalWidth || !naturalHeight || !boxWidth || !boxHeight) return null;
  if (file >= PHOTO_ORIGINAL_WIDTH) return null;
  const drawn = Math.max(boxWidth, (boxHeight * naturalWidth) / naturalHeight);
  const needed = Math.round(drawn * dpr);
  if (file >= needed * 0.97) return null;
  return `blurry photo: ${file}w file, drawn ${Math.round(drawn)} px x ${dpr} = ${needed}w needed (${src.slice(0, 140)})`;
}
