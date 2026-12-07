"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/players", label: "Players" },
  { href: "/teams", label: "Teams" },
  { href: "/games", label: "Games" },
  { href: "/standings", label: "Standings" },
  { href: "/mvp", label: "MVP" },
];

function isActive(pathname: string, href: string) {
  // "/" is active only on the home page; the others on their subpages too (/players/123).
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** A client component because it uses usePathname() to know which page is open. */
export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="EuroElite home">
          <Logo />
          <span className="hidden font-display text-2xl leading-none font-extrabold tracking-tight sm:inline">
            Euro<span className="text-accent-ink">Elite</span>
          </span>
        </Link>

        <div className="flex h-full items-center gap-1 sm:gap-4">
          <nav className="flex h-full items-stretch sm:gap-4">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  // Below `sm`: tight padding, smaller font, and no "Home" (the logo is the
                  // home link). At 390px the five links are ~282px, which leaves room for
                  // the theme toggle next to them.
                  className={`relative items-center px-1 font-display text-base font-semibold transition-colors sm:flex sm:px-3 sm:text-lg ${
                    item.href === "/" ? "hidden" : "flex"
                  } ${active ? "text-ink" : "text-ink-muted hover:text-ink"}`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="activeNavIndicator"
                      className="absolute inset-x-1 bottom-0 h-[3px] rounded-t-full bg-accent sm:inset-x-3"
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    />
                  )}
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

/** Logo: a ball in an orange square with a cut corner, the same corner as on the cards. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      <path d="M0 0h32v24l-8 8H0z" className="fill-accent" />
      <circle cx="15" cy="15" r="8.5" fill="none" stroke="white" strokeWidth="2" />
      <path
        d="M6.5 15h17M15 6.5v17M9 9c3 3 3 9 0 12M21 9c-3 3-3 9 0 12"
        fill="none"
        stroke="white"
        strokeWidth="1.6"
      />
    </svg>
  );
}
