import { describe, expect, it } from "vitest";

import { SECTIONS, STATS_LINKS, activeSection, matchesPrefix, sitePath } from "./nav";

const section = (path: string) => {
  const i = activeSection(path);
  return i == null ? null : SECTIONS[i].id;
};

describe("activeSection", () => {
  it("marks home only on the home page itself", () => {
    expect(section("/")).toBe("home");
    expect(section("/unknown")).toBeNull();
  });

  it("puts every game route under Games", () => {
    expect(section("/games")).toBe("games");
    expect(section("/games/round/3")).toBe("games");
    expect(section("/games/team/par")).toBe("games");
    expect(section("/games/123")).toBe("games");
  });

  it("puts players, teams, standings and the MVP race under Stats", () => {
    for (const path of [
      "/stats",
      "/players",
      "/players/012948",
      "/teams",
      "/teams/par/schedule",
      "/standings",
      "/mvp",
      "/mvp/2026-11",
    ]) {
      expect(section(path)).toBe("stats");
    }
  });

  it("marks Stats on every page of its menu, with or without a query", () => {
    for (const link of STATS_LINKS) {
      expect(section(link.href)).toBe("stats");
    }
    // usePathname never carries the query, but the table links do
    expect(section(new URL("/players?sort=pts", "http://x").pathname)).toBe("stats");
  });

  it("marks nothing on the 404 page, even under a section's prefix", () => {
    // An unknown path matches no section on its own...
    expect(activeSection("/this-page-does-not-exist")).toBeNull();
    // ...but a 404 rendered by notFound() inside a section has its prefix
    expect(section("/players/nope")).toBe("stats");
    for (const path of ["/players/nope", "/games/99999", "/mvp/1999-01", "/", "/x"]) {
      expect(activeSection(path, true)).toBeNull();
    }
  });

  it("knows the new pages", () => {
    expect(section("/fantasy")).toBe("fantasy");
    expect(section("/more")).toBe("more");
  });
});

describe("sitePath", () => {
  it("turns the server's name of the home page into the browser's (React #418)", () => {
    expect(sitePath("/index")).toBe("/");
    expect(section(sitePath("/index"))).toBe("home");
    for (const path of ["/", "/games", "/games/176"]) expect(sitePath(path)).toBe(path);
  });
});

describe("matchesPrefix", () => {
  it("matches whole path segments only", () => {
    expect(matchesPrefix("/games", "/games")).toBe(true);
    expect(matchesPrefix("/games/1", "/games")).toBe(true);
    expect(matchesPrefix("/gamesx", "/games")).toBe(false);
    expect(matchesPrefix("/more-stuff", "/more")).toBe(false);
  });
});
