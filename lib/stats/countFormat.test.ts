import { describe, expect, it } from "vitest";

import { formatCount } from "./countFormat";

describe("formatCount", () => {
  it("uses fixed decimals like formatStat", () => {
    expect(formatCount(4.06)).toBe("4.1");
    expect(formatCount(12)).toBe("12.0");
    expect(formatCount(48.25, { decimals: 0 })).toBe("48");
  });

  it("writes negatives with a real minus sign", () => {
    expect(formatCount(-2.34)).toBe("−2.3");
  });

  it("never shows a negative zero", () => {
    expect(formatCount(-0.04)).toBe("0.0");
    expect(formatCount(-0.04, { signed: true })).toBe("+0.0");
  });

  it("signs a difference", () => {
    expect(formatCount(1.46, { signed: true })).toBe("+1.5");
    expect(formatCount(-1.46, { signed: true })).toBe("−1.5");
  });
});
