import { describe, expect, it } from "vitest";

import { crestClipped, crestTransform } from "./crests";

describe("crestTransform", () => {
  it("is nothing for a crest without an entry", () => {
    expect(crestTransform("RMB")).toBeUndefined();
    expect(crestClipped("RMB")).toBe(false);
  });

  it("only scales a centered crest", () => {
    expect(crestTransform("PAN")).toBe("scale(1.2)");
    expect(crestClipped("PAN")).toBe(false);
  });

  it("moves Milano's mark (center at 28 % of the height) to the middle and clips", () => {
    // (0.5 - 0.28) * 1.45 = 0.319 of the box
    expect(crestTransform("MIL")).toBe("translateY(31.9%) scale(1.45)");
    expect(crestClipped("MIL")).toBe(true);
  });
});
