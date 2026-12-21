import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";

import { LiveFinalRefresh } from "@/components/games/LiveFinalRefresh";
import { BottomNav } from "@/components/layout/BottomNav";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import {
  INPUT_MODALITY_SCRIPT,
  THEME_COLORS,
  THEME_SCRIPT,
} from "@/components/layout/theme";

import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EuroElite – EuroLeague stats and form", template: "%s · EuroElite" },
  description: "Live EuroLeague player and team stats, current form and season leaders.",
};

export const viewport: Viewport = {
  // The browser bar takes the page background (--bg) of each theme; a stored
  // choice overrides it on the client (`syncThemeColor`).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  // Without "cover" iOS reports 0 for env(safe-area-inset-*), and the bottom bar
  // would sit under the home indicator.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme (and the input script
    // data-input) on <html> before React hydrates, so the attributes differ from
    // the server HTML on purpose.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Runs while the browser parses <head>, before the first paint: no theme flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INPUT_MODALITY_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <SiteHeader />
        {/* Below md the fixed bottom bar (4rem + safe area) would cover the end of
            the page; this padding is exactly its height. */}
        <div className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-10 md:pb-24">
            {children}
          </main>
          <Footer />
        </div>
        <BottomNav />
        {/* A live game on this page turned final: refresh until the sync has it. */}
        <LiveFinalRefresh />
        {/* Vercel Web Analytics: pageviews only (no custom events on Hobby), no
            cookies. Loads /_vercel/insights/script.js, which exists only on Vercel. */}
        <Analytics />
      </body>
    </html>
  );
}
