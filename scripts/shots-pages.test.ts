import { describe, expect, it } from "vitest";

import {
  DEFAULT_BASE,
  PAGES,
  pageUrl,
  parseArgs,
  loadedWidth,
  photoShortfall,
  selectRuns,
  summarizeError,
  WIDTHS,
} from "./shots-pages.mjs";

describe("parseArgs", () => {
  it("defaults to no filters and the local server", () => {
    expect(parseArgs([])).toEqual({
      pages: [],
      widths: [],
      themes: [],
      base: DEFAULT_BASE,
      dpr: null,
      time: null,
      help: false,
    });
  });

  it("reads BASE_URL from env, --base wins", () => {
    expect(parseArgs([], { BASE_URL: "http://x:1" }).base).toBe("http://x:1");
    expect(parseArgs(["--base", "http://y:2/"], { BASE_URL: "http://x:1" }).base).toBe(
      "http://y:2",
    );
  });

  it("accepts repeated and comma separated widths, and --flag=value", () => {
    expect(parseArgs(["--width", "390,1280", "--width=320"]).widths).toEqual([
      390, 1280, 320,
    ]);
  });

  it("rejects unknown flags, widths, themes and missing values", () => {
    expect(() => parseArgs(["--foo", "1"])).toThrow(/Unknown argument/);
    expect(() => parseArgs(["--width", "800"])).toThrow(/Unknown width/);
    expect(() => parseArgs(["--theme", "blue"])).toThrow(/Unknown theme/);
    expect(() => parseArgs(["--page"])).toThrow(/needs a value/);
    expect(() => parseArgs(["--page", "--width", "390"])).toThrow(/needs a value/);
    expect(() => parseArgs(["--dpr", "4"])).toThrow(/Unknown dpr/);
  });

  it("reads --time as ms, rejects a bad date", () => {
    expect(parseArgs(["--time", "2026-12-10T20:30:00Z"]).time).toBe(
      Date.parse("2026-12-10T20:30:00Z"),
    );
    expect(() => parseArgs(["--time", "tonight"])).toThrow(/Unknown time/);
  });

  it("reads --dpr", () => {
    expect(parseArgs(["--dpr", "3"]).dpr).toBe(3);
  });
});

describe("loadedWidth", () => {
  it("reads the loader's width from currentSrc", () => {
    expect(loadedWidth("https://cdn.test/a.png?width=384&quality=85&format=webp")).toBe(
      384,
    );
  });

  it("is null for the original file or no URL", () => {
    expect(loadedWidth("https://cdn.test/a.png")).toBeNull();
    expect(loadedWidth("")).toBeNull();
  });
});

describe("photoShortfall", () => {
  const src = (w: number) => `https://cdn.test/p.png?width=${w}&quality=85`;
  // naturalWidth/Height as the browser reports them (only the 3:4 ratio matters)
  const photo = { naturalWidth: 192, naturalHeight: 256, boxWidth: 203, boxHeight: 271 };

  it("flags a file narrower than the drawn width x DPR", () => {
    expect(photoShortfall({ ...photo, src: src(192), dpr: 1 })).toMatch(
      /192w file, drawn 203 px x 1 = 203w/,
    );
    expect(photoShortfall({ ...photo, src: src(384), dpr: 2 })).toMatch(/= 407w needed/);
  });

  it("passes a file wide enough, within 3% for rounding", () => {
    expect(photoShortfall({ ...photo, src: src(640), dpr: 2 })).toBeNull();
    expect(photoShortfall({ ...photo, src: src(198), dpr: 1 })).toBeNull();
  });

  it("uses the height when object-cover draws the photo wider than its box", () => {
    // 3:4 photo in a 66 x 132 box: drawn 99 px wide, so 2x needs 198
    const tall = { naturalWidth: 192, naturalHeight: 256, boxWidth: 66, boxHeight: 132 };
    expect(photoShortfall({ ...tall, src: src(192), dpr: 2 })).toMatch(
      /drawn 99 px x 2 = 198w/,
    );
  });

  it("never flags the original file, or an image not laid out", () => {
    expect(photoShortfall({ ...photo, src: src(750), dpr: 3 })).toBeNull();
    expect(
      photoShortfall({ ...photo, src: "https://cdn.test/p.png", dpr: 3 }),
    ).toBeNull();
    expect(photoShortfall({ ...photo, src: src(96), boxWidth: 0, dpr: 2 })).toBeNull();
  });
});

describe("selectRuns", () => {
  it("runs everything without filters", () => {
    expect(selectRuns()).toHaveLength(PAGES.length * WIDTHS.length * 2);
  });

  it("a path picks every tab of that page", () => {
    const runs = selectRuns({ pages: ["/players/012597"], widths: [390] });
    expect(runs.map((r) => `${r.theme}:${r.page.name}`)).toEqual([
      "light:player-012597",
      "light:player-012597-log",
      "light:player-012597-stats",
      "light:player-012597-info",
      "dark:player-012597",
      "dark:player-012597-log",
      "dark:player-012597-stats",
      "dark:player-012597-info",
    ]);
  });

  it("a path with a hash or a name picks one tab", () => {
    const byHash = selectRuns({
      pages: ["/games/144#box"],
      widths: [1280],
      themes: ["dark"],
    });
    const byName = selectRuns({
      pages: ["game-144-box"],
      widths: [1280],
      themes: ["dark"],
    });
    expect(byHash.map((r) => r.page.name)).toEqual(["game-144-box"]);
    expect(byName).toEqual(byHash);
    expect(selectRuns({ pages: ["/games/144#"] }).every((r) => !r.page.hash)).toBe(true);
  });

  it("a path picks its query variants, a path with a query only that one", () => {
    const names = (filter: string) =>
      selectRuns({ pages: [filter], widths: [320], themes: ["light"] }).map(
        (r) => r.page.name,
      );
    expect(names("/standings")).toEqual([
      "standings",
      "standings-gb",
      "standings-calendar",
      "standings-margins",
      "standings-streaks",
    ]);
    expect(names("/standings?view=gb")).toEqual(["standings-gb"]);
    expect(names("/players")).toEqual(["players", "players-pts-totals"]);
  });

  it("ignores a trailing slash, picks nothing for an unknown page", () => {
    expect(
      selectRuns({ pages: ["/teams/"], widths: [320], themes: ["light"] }),
    ).toHaveLength(1);
    expect(selectRuns({ pages: ["/nope"] })).toEqual([]);
  });
});

describe("summarizeError", () => {
  it("keeps the first line and the hydration diff lines", () => {
    const text = [
      "A tree hydrated but some attributes didn't match.",
      "",
      "- A server/client branch `if (typeof window !== 'undefined')`.",
      "  <div",
      '+   data-x="1"',
      '-   data-x="2"',
    ].join("\n");
    expect(summarizeError(text)).toBe(
      "A tree hydrated but some attributes didn't match.\n" +
        '      + data-x="1"\n' +
        '      - data-x="2"',
    );
    expect(summarizeError("Boom\nat foo")).toBe("Boom");
  });
});

describe("pageUrl", () => {
  it("fills in the default day and appends the hash", () => {
    const date = PAGES.find((p) => p.name === "games-date")!;
    const box = PAGES.find((p) => p.name === "game-144-box")!;
    expect(pageUrl("http://h", date, "2026-12-10")).toBe(
      "http://h/games/date/2026-12-10",
    );
    expect(pageUrl("http://h", box)).toBe("http://h/games/144#box");
  });
});
