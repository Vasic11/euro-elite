import { describe, expect, it } from "vitest";

import { computeForm, trendFor } from "./form";

describe("computeForm", () => {
  it("uzima samo poslednjih N utakmica", () => {
    // prosek poslednje 3: (10 + 20 + 30) / 3 = 20
    const form = computeForm([0, 0, 10, 20, 30], 3, 12);
    expect(form?.games).toBe(3);
    expect(form?.formPir).toBe(20);
    expect(form?.delta).toBe(8);
  });

  it("radi i kad je odigrano manje utakmica od prozora", () => {
    const form = computeForm([10, 14], 5, 12);
    expect(form?.games).toBe(2);
    expect(form?.formPir).toBe(12);
  });

  it("vraća null ako igrač nije igrao", () => {
    expect(computeForm([], 5, 0)).toBeNull();
  });
});

describe("trendFor", () => {
  it("koristi 15% proseka kao prag kad je prosek veliki", () => {
    // prosek 20 -> prag 3
    expect(trendFor(3, 20)).toBe("up");
    expect(trendFor(2.9, 20)).toBe("steady");
    expect(trendFor(-3, 20)).toBe("down");
  });

  it("koristi minimum 1 kad je prosek mali", () => {
    // prosek 4 -> 15% je 0.6, ali važi minimum 1
    expect(trendFor(0.9, 4)).toBe("steady");
    expect(trendFor(1, 4)).toBe("up");
    // prosek 1: +0.5 je u relativnom smislu 50%, ali ispod apsolutnog minimuma
    expect(trendFor(0.5, 1)).toBe("steady");
  });

  it("pad sa 4.1 na 2.6 nije steady", () => {
    const form = computeForm([5, 5, 2, 3, 2.8], 3, 4.1);
    expect(form?.formPir).toBeCloseTo(2.6);
    expect(form?.trend).toBe("down");
  });

  it("odlučuje po vrednosti zaokruženoj kao na ekranu", () => {
    // -1.46 se prikazuje kao -1.5, prag je 1 -> down
    expect(trendFor(-1.46, 4.06)).toBe("down");
    // prosek 20 -> prag 3; 2.96 se prikazuje kao 3.0 -> up
    expect(trendFor(2.96, 20)).toBe("up");
    expect(trendFor(2.94, 20)).toBe("steady");
  });

  it("veliki prosek: 20 -> 17 je pad, 20 -> 18 je steady", () => {
    expect(trendFor(-3, 20)).toBe("down");
    expect(trendFor(-2, 20)).toBe("steady");
  });
});
