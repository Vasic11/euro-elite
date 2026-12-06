import { describe, expect, it } from "vitest";

import { hostLabel, prodBanner } from "./db-target.mjs";

const direct =
  "postgresql://owner:s3cret-pass@ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const pooled =
  "postgresql://owner:s3cret-pass@ep-cool-name-123456-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require";

describe("hostLabel", () => {
  it("returns only the first label of the host", () => {
    expect(hostLabel(direct)).toBe("ep-cool-name-123456");
    expect(hostLabel(pooled)).toBe("ep-cool-name-123456-pooler");
  });

  it("says when the variable is missing or not a URL", () => {
    expect(hostLabel(undefined)).toBe("(not set)");
    expect(hostLabel("")).toBe("(not set)");
    expect(hostLabel("not a url")).toBe("(invalid URL)");
  });
});

describe("prodBanner", () => {
  it("names both variables and never prints the password or user", () => {
    const text = prodBanner({ DATABASE_URL: direct, DATABASE_URL_POOLED: pooled }).join(
      "\n",
    );
    expect(text).toContain("PROD DATABASE");
    expect(text).toContain("ep-cool-name-123456-pooler");
    expect(text).not.toContain("s3cret");
    expect(text).not.toContain("owner");
    expect(text).not.toContain("neon.tech");
  });
});
