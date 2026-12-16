import { describe, expect, it } from "vitest";

import {
  CLUB_CODES_FOR_TEST,
  clubSurface,
  contrastRatio,
  mutedText,
  surfaceFor,
} from "./clubColors";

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

describe("mutedText", () => {
  it("keeps 4.5:1 on every club surface, and is never stronger than the text", () => {
    for (const code of CLUB_CODES_FOR_TEST) {
      const surface = clubSurface(code);
      if (!surface) continue;
      const muted = mutedText(surface);
      const ratio = contrastRatio(muted, surface.background);
      expect(ratio, code).toBeGreaterThanOrEqual(4.5);
      expect(ratio, code).toBeLessThanOrEqual(
        contrastRatio(surface.text, surface.background),
      );
    }
  });

  it("mutes a lot where there is room (Partizan black), a little on Milano red", () => {
    const black = clubSurface("PAR")!;
    expect(mutedText(black)).toBe("#a3a3a3"); // 60%
    // White on Milano red is ~5:1: only 90% still reaches 4.5:1
    expect(mutedText(clubSurface("MIL")!)).toBe("#fbe6e8");
  });

  it("stays the full text color when no step keeps 4.5:1", () => {
    const tight = surfaceFor("#c62828")!; // white on it is ~5.6:1
    expect(contrastRatio(mutedText(tight), tight.background)).toBeGreaterThanOrEqual(4.5);
    const edge = { background: "#767676", text: "#ffffff" }; // exactly ~4.5:1
    expect(mutedText(edge)).toBe("#ffffff");
  });

  it("checks the clubs named for the home cards", () => {
    // Milano and Maccabi carry text; Partizan, Virtus, Fenerbahce white on dark
    for (const code of ["MIL", "PAR", "VIR", "ULK", "TEL"]) {
      expect(clubSurface(code), code).not.toBeNull();
    }
    expect(clubSurface("TEL")?.text).toBe("#14161a");
  });
});
