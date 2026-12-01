import { describe, expect, it } from "vitest";

import { isPreviewBuild, previewSample } from "./previewSample";

describe("previewSample", () => {
  it("puts the must-have codes first, then the rest in code order", () => {
    expect(previewSample(["005", "003", "009", "001"], ["009"], 3)).toEqual([
      "009",
      "001",
      "003",
    ]);
  });

  it("skips must-have codes that are not in the season", () => {
    expect(previewSample(["002", "001"], ["999", "002"], 5)).toEqual(["002", "001"]);
  });

  it("never repeats a code", () => {
    const sample = previewSample(["001", "001", "002"], ["002", "002"], 10);
    expect(sample).toEqual(["002", "001"]);
  });

  it("returns exactly the sample size when there are enough codes", () => {
    const codes = Array.from({ length: 50 }, (_, i) => String(i).padStart(6, "0"));
    const sample = previewSample(codes, ["014220", "000049"], 20);
    expect(sample).toHaveLength(20);
    expect(sample[0]).toBe("000049");
  });

  it("uses the default players and size", () => {
    const codes = [
      "014196",
      "009664",
      "014220",
      ...Array.from({ length: 30 }, (_, i) => `1${i}`),
    ];
    const sample = previewSample(codes);
    expect(sample.slice(0, 3)).toEqual(["014220", "009664", "014196"]);
    expect(sample).toHaveLength(20);
  });
});

describe("isPreviewBuild", () => {
  it.each([
    ["preview", true],
    ["production", false],
    [undefined, false],
  ])("VERCEL_ENV=%s -> %s", (value, expected) => {
    expect(isPreviewBuild({ VERCEL_ENV: value } as unknown as NodeJS.ProcessEnv)).toBe(
      expected,
    );
  });
});
