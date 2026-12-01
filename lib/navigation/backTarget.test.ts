import { describe, expect, it } from "vitest";

import { backTarget } from "./backTarget";

const teamNames = { red: "Crvena Zvezda", zal: "Zalgiris" };

describe("backTarget", () => {
  it("returns home for /", () => {
    expect(backTarget("/", teamNames)).toEqual({ href: "/", label: "Home" });
  });

  it("returns a known club page with its short name", () => {
    expect(backTarget("/teams/red", teamNames)).toEqual({
      href: "/teams/red",
      label: "Back to Crvena Zvezda",
    });
  });

  it.each([
    null,
    "",
    "/teams/xyz",
    "/teams/constructor",
    "/teams/red/results",
    "https://evil.example/teams/red",
    "//evil.example",
    "/games/12a",
    "/games/",
    "/players/abc",
    "/games/round/0",
    "/games/round/abc",
    "/games/round/",
    "/games/team/xyz",
    "/games/team/constructor",
  ])("falls back to the player list for %j", (from) => {
    expect(backTarget(from, teamNames)).toEqual({
      href: "/players",
      label: "All players",
    });
  });

  it("returns a game page", () => {
    expect(backTarget("/games/66", teamNames)).toEqual({
      href: "/games/66",
      label: "Back to game",
    });
  });

  it("returns a round of the games index", () => {
    expect(backTarget("/games/round/12", teamNames)).toEqual({
      href: "/games/round/12",
      label: "Back to round 12",
    });
  });

  it("returns a known club's games", () => {
    expect(backTarget("/games/team/zal", teamNames)).toEqual({
      href: "/games/team/zal",
      label: "Back to Zalgiris games",
    });
  });

  it("returns a player page", () => {
    expect(backTarget("/players/014220", teamNames)).toEqual({
      href: "/players/014220",
      label: "Back to player",
    });
  });

  it("uses the given fallback", () => {
    const home = { href: "/", label: "Home" };
    expect(backTarget(null, teamNames, home)).toEqual(home);
  });
});
