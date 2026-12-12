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

/** The pages behind "Stats": the desktop dropdown and the /stats hub. */
export const STATS_LINKS = [
  {
    href: "/players",
    label: "Players",
    description: "Every active player with per-game averages, form and game logs.",
  },
  {
    href: "/teams",
    label: "Teams",
    description: "All clubs with rosters, results, schedule and team numbers.",
  },
  {
    href: "/standings",
    label: "Standings",
    description: "The regular season table with home, away and last-10 records.",
  },
  {
    href: "/mvp",
    label: "MVP race",
    description: "Our MVP of the Month and Season MVP index, round by round.",
  },
] as const;

/** `/players` matches `/players` and `/players/123`, never `/playersx`. */
export function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Index of the section the path belongs to, or null (404, unknown pages). */
export function activeSection(pathname: string): number | null {
  const index = SECTIONS.findIndex((s) =>
    s.prefixes.some((p) => matchesPrefix(pathname, p)),
  );
  return index === -1 ? null : index;
}
