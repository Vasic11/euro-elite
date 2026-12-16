import { describe, expect, it } from "vitest";

import { crestBox, crestClipped, crestTransform } from "./crests";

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

describe("crestBox", () => {
  it("is nothing for a crest without an entry", () => {
    expect(crestBox("RMB")).toBeUndefined();
  });

  it("centers an enlarged crest", () => {
    // (1 - 1.12) / 2 = -0.06 on both axes
    expect(crestBox("ASV")).toEqual({ top: "-6%", left: "-6%", size: "112%" });
  });

  it("puts the focus point in the middle, like crestTransform", () => {
    // 0.5 - 0.391 * 1.4 = -0.0474
    expect(crestBox("PAN")).toEqual({ top: "-4.74%", left: "-20%", size: "140%" });
    // Milano: 0.5 - 0.28 * 1.45 = 0.094
    expect(crestBox("MIL")).toEqual({ top: "9.4%", left: "-22.5%", size: "145%" });
  });
});
