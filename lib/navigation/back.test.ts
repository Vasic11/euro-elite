import { describe, expect, it } from "vitest";

import { canGoBackInApp, currentNavigationIndex } from "./back";

describe("canGoBackInApp", () => {
  it("ide nazad kad je pre ove stranice bila naša stranica", () => {
    expect(canGoBackInApp(1)).toBe(true);
    expect(canGoBackInApp(5)).toBe(true);
  });

  it("vodi na podrazumevanu listu kad je stranica otvorena direktno", () => {
    expect(canGoBackInApp(0)).toBe(false);
  });

  it("vodi na listu kad browser nema Navigation API", () => {
    expect(canGoBackInApp(undefined)).toBe(false);
    expect(canGoBackInApp(null)).toBe(false);
  });
});

describe("currentNavigationIndex", () => {
  it("čita indeks trenutnog unosa", () => {
    expect(currentNavigationIndex({ navigation: { currentEntry: { index: 2 } } })).toBe(
      2,
    );
  });

  it("vraća undefined bez API-ja ili bez trenutnog unosa", () => {
    expect(currentNavigationIndex({})).toBeUndefined();
    expect(
      currentNavigationIndex({ navigation: { currentEntry: null } }),
    ).toBeUndefined();
  });
});
