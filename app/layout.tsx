import type { Metadata } from "next";

import { Navbar } from "@/components/layout/Navbar";
import { THEME_SCRIPT } from "@/components/layout/theme";

import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EuroElite – EuroLeague stats and form", template: "%s · EuroElite" },
  description: "Live EuroLeague player and team stats, current form and season leaders.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React
    // hydrates, so the attribute differs from the server HTML on purpose.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Runs while the browser parses <head>, before the first paint: no theme flash. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <Navbar />
        <main className="mx-auto w-full max-w-7xl px-4 pt-8 pb-24 sm:px-8 sm:pt-12">
          {children}
        </main>
      </body>
    </html>
  );
}
