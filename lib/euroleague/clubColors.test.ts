import { describe, expect, it } from "vitest";

import { clubSurface, contrastRatio, surfaceFor } from "./clubColors";

describe("contrastRatio", () => {
  it("matches the WCAG extremes", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});

describe("surfaceFor", () => {
  it("puts white text on dark and strong club colors", () => {
    expect(surfaceFor("#1a1a1a")?.text).toBe("#ffffff"); // Partizan black
    expect(surfaceFor("#102a5c")?.text).toBe("#ffffff"); // Fenerbahce navy
    expect(surfaceFor("#d6001c")?.text).toBe("#ffffff"); // Milano red
  });

  it("switches to dark text where white does not reach 4.5:1", () => {
    expect(surfaceFor("#ffd100")?.text).toBe("#14161a"); // Maccabi / Fenerbahce yellow
    expect(surfaceFor("#eb6608")?.text).toBe("#14161a"); // Valencia orange
  });

  it("has no surface for a nearly white club color", () => {
    expect(surfaceFor("#ffffff")).toBeNull(); // a white kit (Milano away)
    expect(surfaceFor("#f4f4f4")).toBeNull();
  });

  it("always keeps the chosen text at 4.5:1 or more, for every club", () => {
    const codes = ["ASV", "BAR", "BAS", "BES", "DUB", "HTA", "IST", "MAD", "MIL", "MUN"];
    codes.push("OLY", "PAM", "PAN", "PAR", "PRS", "RED", "TEL", "ULK", "VIR", "ZAL");
    for (const code of codes) {
      const surface = clubSurface(code);
      expect(surface, code).not.toBeNull();
      expect(
        contrastRatio(surface!.text, surface!.background),
        code,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
