"use client";

/**
 * Image loader for next/image (`images.loaderFile` in next.config.ts).
 *
 * Player photos and club crests come from the CDNs EuroLeague uses. Both run
 * imgproxy, which resizes on the fly from query parameters (`?width=200` on a
 * 750x1000 PNG of 650 KB gives a 200 px WebP of ~11 KB). So the CDN does the
 * work Vercel's Image Optimization did, and those transformations are no
 * longer counted against the Vercel limit. next/image still builds `srcset`
 * from `sizes`, so phones and retina screens get the exact width they need.
 *
 * The parameters are not a documented API of those CDNs. If they ever stop
 * working, the CDN returns the original file: still sharp, only heavier.
 */

/** Hosts behind imgproxy (checked with curl, December 2026). */
export const RESIZING_HOSTS = ["media-cdn.cortextech.io", "media-cdn.incrowdsports.com"];

const DEFAULT_QUALITY = 75;

type LoaderProps = { src: string; width: number; quality?: number };

export default function cdnLoader({ src, width, quality }: LoaderProps): string {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return src; // a local path: served as is
  }
  // SVG is already sharp at any size; other hosts cannot resize.
  if (!RESIZING_HOSTS.includes(url.hostname) || url.pathname.endsWith(".svg")) {
    return src;
  }
  url.searchParams.set("width", String(width));
  url.searchParams.set("quality", String(quality ?? DEFAULT_QUALITY));
  url.searchParams.set("format", "webp");
  return url.toString();
}
