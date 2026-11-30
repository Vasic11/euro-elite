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
  ])("falls back to the player list for %j", (from) => {
    expect(backTarget(from, teamNames)).toEqual({
      href: "/players",
      label: "All players",
    });
  });
});
