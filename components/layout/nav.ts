/**
 * The five sections of the site and which routes belong to each. Shared by
 * the desktop header and the phone's bottom bar, so both always agree on what
 * is active.
 */
export type SectionId = "home" | "games" | "stats" | "fantasy" | "more";

export type Section = {
  id: SectionId;
  href: string;
  label: string;
  /** Path prefixes that belong to the section ("/" matches only the home page). */
  prefixes: string[];
};

export const SECTIONS: Section[] = [
  { id: "home", href: "/", label: "Home", prefixes: ["/"] },
  { id: "games", href: "/games", label: "Games", prefixes: ["/games"] },
  {
    id: "stats",
    href: "/stats",
    label: "Stats",
    prefixes: ["/stats", "/players", "/teams", "/standings", "/mvp"],
  },
  { id: "fantasy", href: "/fantasy", label: "Fantasy", prefixes: ["/fantasy"] },
  { id: "more", href: "/more", label: "More", prefixes: ["/more"] },
];

/**
 * The five parts of the Stats section: the desktop dropdown, the section's
 * side menu (from `lg`) and its tabs on a phone (`shortLabel`).
 */
export const STATS_LINKS = [
  {
    href: "/stats",
    label: "Leaders",
    shortLabel: "Leaders",
    description: "Top 10 in every category, per game or season totals.",
  },
  {
    href: "/players",
    label: "Players",
    shortLabel: "Players",
    description: "Every player in one sortable table, every box score column.",
  },
  {
    href: "/teams",
    label: "Teams",
    shortLabel: "Teams",
    description: "All 20 clubs side by side: record, scoring, shooting, boards.",
  },
  {
    href: "/standings",
    label: "Standings",
    shortLabel: "Standings",
    description: "The regular season table with home, away and last-10 records.",
  },
  {
    href: "/mvp",
    label: "MVP race",
    shortLabel: "MVP",
    description: "Our MVP of the Month and Season MVP index, round by round.",
  },
] as const;

export type StatsHref = (typeof STATS_LINKS)[number]["href"];

/**
 * `usePathname()` as the visitor sees it. When Vercel renders the home page
 * again after a sync (ISR), the server's pathname is "/index", while the
 * browser's is "/": without this the server HTML has no active "Home" and
 * React throws a hydration mismatch (#418). Every navigation component goes
 * through it.
 */
export function sitePath(pathname: string): string {
  return pathname === "/index" ? "/" : pathname;
}

/** `/players` matches `/players` and `/players/123`, never `/playersx`. */
export function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Index of the section the path belongs to, or null: an unknown path, and
 * the 404 page anywhere (`notFound`), even under a section's prefix
 * (`/players/nope`), so no tab is lit on it.
 */
export function activeSection(pathname: string, notFound = false): number | null {
  if (notFound) return null;
  const index = SECTIONS.findIndex((s) =>
    s.prefixes.some((p) => matchesPrefix(pathname, p)),
  );
  return index === -1 ? null : index;
}
