import type { Metadata } from "next";
import Link from "next/link";

import { NotFoundMarker } from "@/components/layout/notFoundPage";

export const metadata: Metadata = { title: "Page not found" };

/** Where a lost visitor most likely wanted to go. /games opens the current round. */
const POPULAR = [
  { href: "/", label: "Home" },
  { href: "/games", label: "Games", detail: "Current round" },
  { href: "/standings", label: "Standings" },
  { href: "/players", label: "Players" },
  { href: "/mvp", label: "MVP race" },
];

/**
 * Every 404 of the site: unknown URLs and every `notFound()` (game, round,
 * day, club, MVP month). The header and the bottom bar come from the root
 * layout, so an installed app (no browser Back button) always has a way
 * out; `NotFoundMarker` tells them no section is active here (the path
 * may still carry a section's prefix). Static: reads no data, so a
 * mistyped URL costs nothing.
 */
export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-4xl gap-6 py-4 sm:py-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <NotFoundMarker />
      <section className="relative overflow-hidden rounded-lg bg-paper p-6 ring-1 ring-line sm:p-10">
        <Ball className="pointer-events-none absolute -right-12 -bottom-14 size-56 text-accent opacity-15 sm:size-72" />
        <div className="relative">
          <p className="font-display text-8xl leading-none font-extrabold text-accent-ink tabular-nums sm:text-9xl">
            404
          </p>
          <h1 className="mt-4 font-display text-4xl leading-none font-extrabold uppercase sm:text-5xl">
            Air ball
          </h1>
          <p className="mt-3 max-w-sm text-ink-muted">
            This page doesn&apos;t exist or has moved. Try one of these instead.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-12 w-full items-center justify-center rounded-md bg-accent px-6 font-display text-lg font-bold whitespace-nowrap text-on-accent outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-ink sm:w-auto"
            >
              Back to home
            </Link>
            <Link
              href="/players#search"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-paper px-6 font-display text-lg font-bold whitespace-nowrap ring-1 ring-line outline-none hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent sm:w-auto"
            >
              <SearchIcon />
              Search player
            </Link>
          </div>
        </div>
      </section>

      <nav
        aria-labelledby="popular-title"
        className="rounded-lg bg-paper p-5 ring-1 ring-line sm:p-6"
      >
        <h2
          id="popular-title"
          className="font-display text-2xl leading-none font-extrabold uppercase"
        >
          Popular
        </h2>
        <ul className="mt-4 divide-y divide-line">
          {POPULAR.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="group flex min-h-12 items-center justify-between gap-3 py-2 font-semibold outline-none hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>
                  {link.label}
                  {link.detail && (
                    <span className="ml-2 text-sm font-normal text-ink-muted">
                      {link.detail}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden
                  className="text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent-ink motion-reduce:transition-none"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** A basketball in outline: the ball and its four seams. */
function Ball({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      aria-hidden
      className={className}
    >
      <circle cx="50" cy="50" r="46" />
      <path d="M50 4v92M4 50h92" />
      <path d="M18 17c12 9 18 21 18 33s-6 24-18 33" />
      <path d="M82 17c-12 9-18 21-18 33s6 24 18 33" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
      className="size-5"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
