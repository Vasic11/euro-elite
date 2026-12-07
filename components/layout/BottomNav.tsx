"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SectionIcon } from "./icons";
import { SECTIONS, activeSection } from "./nav";

/**
 * The phone's tab bar (below `md`), fixed to the bottom above the home
 * indicator (safe-area inset). The layout pads the page by the same height,
 * see `BOTTOM_NAV_SPACE` in app/layout.tsx.
 *
 * The pill behind the active item is ONE element, one column wide (20 %),
 * moved with `translateX(index × 100 %)`: a percentage of its own width, so
 * exactly one column per step. Only `transform` changes, so nothing is laid
 * out again and nothing is measured; with reduced motion it jumps.
 */
export function BottomNav() {
  const pathname = usePathname();
  const active = activeSection(pathname);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-paper/95 pr-[max(0.25rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(0.25rem,env(safe-area-inset-left))] backdrop-blur-md md:hidden"
    >
      {/* No padding on the grid itself, so 20 % of it is exactly one column */}
      <div className="relative mx-auto grid h-16 max-w-md grid-cols-5">
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-1/5 p-1.5 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none ${
            active == null ? "opacity-0" : "opacity-100"
          }`}
          style={{ transform: `translateX(${(active ?? 0) * 100}%)` }}
        >
          <span className="block h-full w-full rounded-xl bg-accent-soft" />
        </span>

        {SECTIONS.map((section, i) => {
          const isActive = active === i;
          return (
            <Link
              key={section.id}
              href={section.href}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset ${
                isActive ? "text-ink" : "text-ink-muted active:text-ink"
              }`}
            >
              <SectionIcon id={section.id} className="h-6 w-6" />
              <span
                className={`text-[11px] leading-none ${isActive ? "font-bold" : "font-medium"}`}
              >
                {section.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
