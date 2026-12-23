"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Brand } from "./Logo";
import { SECTIONS, activeSection, sitePath } from "./nav";
import { useNotFoundPage } from "./notFoundPage";
import { StatsMenu } from "./StatsMenu";
import { ThemeToggle } from "./ThemeToggle";

const LINK =
  "relative flex h-full items-center px-3 font-display text-lg font-semibold transition-colors outline-none focus-visible:text-ink focus-visible:underline";

/**
 * Top bar on every page. On a phone only the logo and the theme toggle (the
 * sections live in the bottom bar); from `md` the five sections, with "Stats"
 * opening a list of the stats pages. A client component for usePathname().
 */
export function SiteHeader() {
  const pathname = sitePath(usePathname());
  const notFound = useNotFoundPage();
  const active = activeSection(pathname, notFound);
  const reduceMotion = useReducedMotion();

  const indicator = (
    <motion.span
      layoutId="activeNavIndicator"
      className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-accent"
      transition={
        reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }
      }
    />
  );

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" aria-label="EuroElite home" className="rounded-md">
          <Brand />
        </Link>

        <div className="flex h-full items-center gap-2">
          <nav aria-label="Main" className="hidden h-full items-stretch md:flex">
            {SECTIONS.map((section, i) => {
              const isActive = active === i;
              const className = `${LINK} ${isActive ? "text-ink" : "text-ink-muted hover:text-ink"}`;
              if (section.id === "stats") {
                return (
                  <StatsMenu
                    key={section.id}
                    active={isActive}
                    linkClassName={className}
                    indicator={indicator}
                  />
                );
              }
              return (
                <Link
                  key={section.id}
                  href={section.href}
                  aria-current={
                    !notFound && pathname === section.href ? "page" : undefined
                  }
                  className={className}
                >
                  {section.label}
                  {isActive && indicator}
                </Link>
              );
            })}
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
