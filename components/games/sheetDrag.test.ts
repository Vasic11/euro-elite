import { describe, expect, it } from "vitest";

import { backdropOpacity, sheetOffset, shouldDismiss } from "./sheetDrag";

describe("sheetOffset", () => {
  it("follows the finger down", () => {
    expect(sheetOffset(0)).toBe(0);
    expect(sheetOffset(120)).toBe(120);
  });

  it("damps and caps an upward pull", () => {
    expect(sheetOffset(-20)).toBe(-4);
    expect(sheetOffset(-500)).toBe(-16);
  });
});

describe("shouldDismiss", () => {
  it("closes past a quarter of the height", () => {
    expect(shouldDismiss(101, 400, 0)).toBe(true);
    expect(shouldDismiss(99, 400, 0)).toBe(false);
  });

  it("closes on a fast flick, even a short one", () => {
    expect(shouldDismiss(30, 400, 0.8)).toBe(true);
    expect(shouldDismiss(30, 400, 0.3)).toBe(false);
  });

  it("never closes when the sheet is at or above its place", () => {
    expect(shouldDismiss(0, 400, 2)).toBe(false);
    expect(shouldDismiss(-10, 400, 2)).toBe(false);
  });
});

describe("backdropOpacity", () => {
  it("fades with the distance pulled", () => {
    expect(backdropOpacity(0, 400)).toBe(1);
    expect(backdropOpacity(-8, 400)).toBe(1);
    expect(backdropOpacity(100, 400)).toBe(0.75);
    expect(backdropOpacity(800, 400)).toBe(0);
  });
});
