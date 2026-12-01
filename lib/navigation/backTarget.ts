/** Where a back button leads and what it says. */
export type BackTarget = { href: string; label: string };

/** Where a back button leads when `?from=` is missing or not one of ours. */
export const PLAYER_LIST_TARGET: BackTarget = { href: "/players", label: "All players" };

/**
 * Back target from the `?from=` query value. Only our own known paths are
 * accepted (home, a club page of a known club, a round or a known club's games in the
 * games index, a game or a player page), never
 * an outside URL; anything else falls back to `fallback`.
 *
 * @param teamNames short club name by lowercase club code, for "Back to Zalgiris"
 */
export function backTarget(
  from: string | null,
  teamNames: Record<string, string>,
  fallback: BackTarget = PLAYER_LIST_TARGET,
): BackTarget {
  if (from === "/") return { href: "/", label: "Home" };

  const teamCode = from?.match(/^\/teams\/([a-z]+)$/)?.[1];
  if (teamCode && Object.hasOwn(teamNames, teamCode)) {
    return { href: `/teams/${teamCode}`, label: `Back to ${teamNames[teamCode]}` };
  }

  const round = from?.match(/^\/games\/round\/([1-9]\d{0,2})$/)?.[1];
  if (round) return { href: `/games/round/${round}`, label: `Back to round ${round}` };

  const gamesTeam = from?.match(/^\/games\/team\/([a-z]+)$/)?.[1];
  if (gamesTeam && Object.hasOwn(teamNames, gamesTeam)) {
    return {
      href: `/games/team/${gamesTeam}`,
      label: `Back to ${teamNames[gamesTeam]} games`,
    };
  }

  const gameCode = from?.match(/^\/games\/(\d{1,6})$/)?.[1];
  if (gameCode) return { href: `/games/${gameCode}`, label: "Back to game" };

  const playerCode = from?.match(/^\/players\/(\d{1,10})$/)?.[1];
  if (playerCode) return { href: `/players/${playerCode}`, label: "Back to player" };

  return fallback;
}
