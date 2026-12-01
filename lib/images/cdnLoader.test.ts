import { describe, expect, it } from "vitest";

import cdnLoader from "./cdnLoader";

const PHOTO = "https://media-cdn.cortextech.io/1dU3/abc.png";
const CREST = "https://media-cdn.incrowdsports.com/789423ac.png";

describe("cdnLoader", () => {
  it("asks the CDN for the width, default quality and WebP", () => {
    expect(cdnLoader({ src: PHOTO, width: 384 })).toBe(
      `${PHOTO}?width=384&quality=75&format=webp`,
    );
  });

  it("works for both CDN hosts and keeps a given quality", () => {
    expect(cdnLoader({ src: CREST, width: 96, quality: 90 })).toBe(
      `${CREST}?width=96&quality=90&format=webp`,
    );
  });

  it("keeps existing query parameters and replaces our own", () => {
    expect(cdnLoader({ src: `${CREST}?v=2&width=10`, width: 64 })).toBe(
      `${CREST}?v=2&width=64&quality=75&format=webp`,
    );
  });

  it("leaves other hosts, SVGs and local paths unchanged", () => {
    const other = "https://example.com/logo.png";
    const svg = "https://media-cdn.incrowdsports.com/crest.svg";
    expect(cdnLoader({ src: other, width: 64 })).toBe(other);
    expect(cdnLoader({ src: svg, width: 64 })).toBe(svg);
    expect(cdnLoader({ src: "/icon.png", width: 64 })).toBe("/icon.png");
  });
});
