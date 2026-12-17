import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Koren projekta je ovaj folder. Bez ovoga Next traži package-lock.json naviše
  // i može da izabere pogrešan folder (npr. C:\Users\user), pa ne prati izmene
  // fajlova kako treba (zato se ranije prikazivao stari CSS).
  turbopack: { root: path.join(__dirname) },
  // The browser keeps prefetched static pages (all of ours are ISR) for 5 min
  // by default, so a tab left open showed old results after a sync. 30 s is
  // the minimum Next allows for `static`; `dynamic` stays at its default 0.
  experimental: { staleTimes: { static: 30 } },
  images: {
    // Player photos and club crests come from EuroLeague's CDNs, which resize
    // images themselves (imgproxy). The custom loader asks them for the right
    // width instead of going through Vercel Image Optimization, so no Vercel
    // transformations are used and `remotePatterns` is no longer needed.
    loader: "custom",
    loaderFile: "./lib/images/cdnLoader.ts",
    // Originals are 750 px wide: the default 1200–3840 widths only upscale.
    deviceSizes: [640, 750, 828, 1080],
    // Next's defaults plus 192: the 96 px game center avatars on a 2x screen
    // would otherwise jump from 128 to 256.
    imageSizes: [32, 48, 64, 96, 128, 192, 256, 384],
    // 75 for crests (the loader's default), 85 for player photos
    // (PlayerImage). Next 16 coerces any other `quality` to the nearest one.
    qualities: [75, 85],
  },
  // The club's old tab pages are tabs of /teams/[code] now (hash): old links
  // and search results land on the same section.
  async redirects() {
    return [
      {
        source: "/teams/:code/results",
        destination: "/teams/:code#games",
        permanent: true,
      },
      {
        source: "/teams/:code/schedule",
        destination: "/teams/:code#games",
        permanent: true,
      },
      {
        source: "/teams/:code/standings",
        destination: "/teams/:code#standings",
        permanent: true,
      },
    ];
  },
  // Basic security headers on every response. No CSP yet: framer-motion and
  // Next's inline scripts would need nonces first.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
