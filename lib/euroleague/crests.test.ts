import { describe, expect, it } from "vitest";

import { crestClipped, crestTransform } from "./crests";

describe("crestTransform", () => {
  it("is nothing for a crest without an entry", () => {
    expect(crestTransform("RMB")).toBeUndefined();
    expect(crestClipped("RMB")).toBe(false);
  });

  it("only scales a centered crest", () => {
    expect(crestTransform("ASV")).toBe("scale(1.12)");
    expect(crestClipped("ASV")).toBe(false);
  });

  it("moves a mark above or below its text to the middle", () => {
    // Text under the mark: moved down. (0.5 - 0.391) * 1.4 = 0.153
    expect(crestTransform("PAN")).toBe("translateY(15.3%) scale(1.4)");
    // Text above it (Baskonia's "KOSNER"): moved up. (0.5 - 0.616) * 1.27 = -0.147
    expect(crestTransform("BAS")).toBe("translateY(-14.7%) scale(1.27)");
    for (const code of ["PAN", "ULK", "BAR", "BAS"])
      expect(crestClipped(code)).toBe(true);
  });

  it("moves Milano's mark (center at 28 % of the height) to the middle and clips", () => {
    // (0.5 - 0.28) * 1.45 = 0.319 of the box
    expect(crestTransform("MIL")).toBe("translateY(31.9%) scale(1.45)");
    expect(crestClipped("MIL")).toBe(true);
  });
});
