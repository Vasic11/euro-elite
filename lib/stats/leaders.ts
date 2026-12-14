import type { Player, SeasonAverages } from "@/lib/euroleague/types";

export type LeaderCategory = {
  key: keyof Pick<
    SeasonAverages,
    "pir" | "points" | "rebounds" | "assists" | "steals" | "blocks"
  >;
  label: string;
};

export const LEADER_CATEGORIES: LeaderCategory[] = [
  { key: "pir", label: "PIR" },
  { key: "points", label: "Points" },
  { key: "rebounds", label: "Rebounds" },
  { key: "assists", label: "Assists" },
  { key: "steals", label: "Steals" },
  { key: "blocks", label: "Blocks" },
];

/**
 * Najmanje utakmica za listu lidera: polovina od broja utakmica najaktivnijeg
 * igrača. Isto pravilo koristi i rang na profilu igrača (`seasonRanks`).
 */
export function minGamesFor(maxGames: number): number {
  return Math.ceil(maxGames / 2);
}

/**
 * Lideri u kategoriji. Uzimamo u obzir samo igrače koji su odigrali bar polovinu
 * utakmica koliko je odigrao najaktivniji igrač; inače bi igrač sa jednom
 * dobrom utakmicom bio "lider" lige.
 */
export function leadersFor(
  players: Player[],
  key: LeaderCategory["key"],
  count = 3,
): Player[] {
  const maxGames = Math.max(0, ...players.map((p) => p.averages?.games ?? 0));
  const minGames = minGamesFor(maxGames);

  return players
    .filter((p) => p.averages && p.averages.games >= minGames)
    .toSorted((a, b) => b.averages![key] - a.averages![key])
    .slice(0, count);
}
