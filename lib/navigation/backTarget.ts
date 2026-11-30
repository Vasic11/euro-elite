/** Where a back button leads and what it says. */
export type BackTarget = { href: string; label: string };

/**
 * Back target from the `?from=` query value. Only our own known paths are
 * accepted (home, or a club page of a known club), never an outside URL;
 * anything else falls back to the player list.
 *
 * @param teamNames short club name by lowercase club code, for "Back to Zalgiris"
 */
export function backTarget(
  from: string | null,
  teamNames: Record<string, string>,
): BackTarget {
  if (from === "/") return { href: "/", label: "Home" };

  const teamCode = from?.match(/^\/teams\/([a-z]+)$/)?.[1];
  if (teamCode && Object.hasOwn(teamNames, teamCode)) {
    return { href: `/teams/${teamCode}`, label: `Back to ${teamNames[teamCode]}` };
  }

  return { href: "/players", label: "All players" };
}
