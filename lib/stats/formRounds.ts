import type { RosterEntry } from "@/lib/data/types";
import type { GameLogEntry, TeamSummary } from "@/lib/euroleague/types";

import type { ScheduledGame } from "./aggregate";

/**
 * One column of the form chart:
 * - `played`: he got on the court (PIR 0 included, it is a real value);
 * - `dnp`: his club played that round while he was with it, he did not play;
 * - `away`: he was not with any of his clubs that round (signed later, left).
 */
export type RoundSlot =
  | { round: number; kind: "played"; game: GameLogEntry }
  | {
      round: number;
      kind: "dnp";
      club: TeamSummary;
      opponent: TeamSummary;
      isHome: boolean;
      gameCode: number;
    }
  | { round: number; kind: "away" };

export type Stint = Pick<
  RosterEntry,
  "role" | "active" | "startDate" | "endDate" | "club"
>;

/** Was he with this stint's club on this date (epoch ms)? */
function covers(stint: Stint, at: number): boolean {
  if (stint.startDate != null && at < stint.startDate) return false;
  // For an active stint `endDate` is the contract end, not a departure.
  if (!stint.active && stint.endDate != null && at >= stint.endDate) return false;
  return true;
}

/**
 * Every round from 1 to the last one his clubs played while he was there,
 * so the chart shows gaps for what they are.
 *
 * @param log games he played (seconds > 0), from `gameLogFromGames`
 * @param stints his roster entries this season (any role; only "J" counts)
 * @param schedule the season schedule
 */
export function roundSlots(
  log: GameLogEntry[],
  stints: Stint[],
  schedule: ScheduledGame[],
): RoundSlot[] {
  const own = stints.filter((s) => s.role === "J");
  const played = new Map(log.map((g) => [g.round, g]));

  // Rounds in which one of his clubs played while he was with it.
  const withClub = new Map<
    number,
    { club: TeamSummary; opponent: TeamSummary; isHome: boolean; gameCode: number }
  >();
  for (const game of schedule) {
    if (!game.played) continue;
    const at = Date.parse(game.date);
    for (const [side, opponent, isHome] of [
      [game.home, game.away, true],
      [game.away, game.home, false],
    ] as const) {
      const stint = own.find((s) => s.club.code === side.code && covers(s, at));
      if (stint && !withClub.has(game.round))
        withClub.set(game.round, {
          club: side,
          opponent,
          isHome,
          gameCode: game.gameCode,
        });
    }
  }

  const lastRound = Math.max(0, ...played.keys(), ...withClub.keys());
  return Array.from({ length: lastRound }, (_, i): RoundSlot => {
    const round = i + 1;
    const game = played.get(round);
    if (game) return { round, kind: "played", game };
    const club = withClub.get(round);
    return club ? { round, kind: "dnp", ...club } : { round, kind: "away" };
  });
}

/**
 * The game a chart column opens: the one he played, or his club's game he
 * missed. Null when he was not with the club (that column is not a link).
 */
export function slotGameCode(slot: RoundSlot): number | null {
  if (slot.kind === "played") return slot.game.gameCode;
  if (slot.kind === "dnp") return slot.gameCode;
  return null;
}

/**
 * The columns of the form window: from the `window`-th last game he played to
 * the last round, so a game he missed in between, or after his last one, shows
 * as DNP. Rounds he was not with a club are left out. The form numbers still
 * come from the games he played (`computeForm`).
 */
export function formColumns(
  slots: RoundSlot[],
  window: number,
): Exclude<RoundSlot, { kind: "away" }>[] {
  const columns = slots.filter((s) => s.kind !== "away");
  let start = columns.length;
  for (let played = 0; start > 0 && played < window;) {
    start--;
    if (columns[start].kind === "played") played++;
  }
  // Never open the window on a DNP from before his first game in it.
  while (start < columns.length && columns[start].kind !== "played") start++;
  return columns.slice(start);
}
