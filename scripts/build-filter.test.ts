import { describe, expect, it } from "vitest";

import { shouldSkipBuild } from "./build-filter.mjs";

describe("shouldSkipBuild", () => {
  it("skips Dependabot branches", () => {
    expect(shouldSkipBuild("dependabot/npm_and_yarn/next-16.4.7")).toBe(true);
    expect(shouldSkipBuild("dependabot/github_actions/actions/checkout-5")).toBe(true);
  });

  it("builds main and our own branches, even one that mentions dependabot", () => {
    expect(shouldSkipBuild("main")).toBe(false);
    expect(shouldSkipBuild("feat/next-up-404")).toBe(false);
    expect(shouldSkipBuild("fix/dependabot-config")).toBe(false);
  });

  it("builds when the branch is unknown", () => {
    expect(shouldSkipBuild(undefined)).toBe(false);
    expect(shouldSkipBuild("")).toBe(false);
  });
});
