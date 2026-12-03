import { describe, expect, it } from "vitest";

import { columnClick, gameHref } from "./columnClick";

describe("columnClick", () => {
  it("mouse click on a game column opens the game", () => {
    expect(columnClick({ linked: true, pointerType: "mouse", modified: false })).toBe(
      "navigate",
    );
  });

  it("keyboard Enter (no pointer) opens the game", () => {
    expect(columnClick({ linked: true, pointerType: null, modified: false })).toBe(
      "navigate",
    );
  });

  it("touch only shows the tooltip, on any column", () => {
    expect(columnClick({ linked: true, pointerType: "touch", modified: false })).toBe(
      "tooltip",
    );
    expect(columnClick({ linked: false, pointerType: "touch", modified: false })).toBe(
      "tooltip",
    );
    expect(columnClick({ linked: true, pointerType: "pen", modified: false })).toBe(
      "tooltip",
    );
  });

  it("leaves ctrl/cmd/shift clicks to the browser (new tab)", () => {
    expect(columnClick({ linked: true, pointerType: "mouse", modified: true })).toBe(
      "browser",
    );
  });

  it("a column he was not with the club for does nothing", () => {
    expect(columnClick({ linked: false, pointerType: "mouse", modified: false })).toBe(
      "none",
    );
    expect(columnClick({ linked: false, pointerType: null, modified: false })).toBe(
      "none",
    );
  });
});

describe("gameHref", () => {
  it("leads back to the profile", () => {
    expect(gameHref(123, "013403")).toBe("/games/123?from=%2Fplayers%2F013403");
  });
});
