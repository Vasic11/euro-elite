/** Compact form of the plays, stored in `game_pbp.events` (~16 KB instead of ~150 KB). */
import type { Play } from "./parse";

/** Version of the stored shape (`game_pbp.format`); bump it when the tuple changes. */
export const PBP_FORMAT = 1;

/** [period, sec, type, side, index in `people`, home, away, num] */
type EncodedPlay = [
  number,
  number,
  string,
  Play["side"],
  number | null,
  number,
  number,
  number,
];

export type EncodedPlays = {
  people: string[];
  events: EncodedPlay[];
  /**
   * Present only when false: baskets are listed out of order, so the final score
   * is right but the running one is not. Read it with `isFlowOk`.
   */
  flowOk?: false;
};

/** Whether the score during the game can be shown (flow chart, runs). */
export function isFlowOk(stored: Pick<EncodedPlays, "flowOk">): boolean {
  return stored.flowOk !== false;
}

export function encodePlays(plays: Play[], flowOk = true): EncodedPlays {
  const index = new Map<string, number>();
  const events = plays.map((p): EncodedPlay => {
    if (p.person !== null && !index.has(p.person)) index.set(p.person, index.size);
    const person = p.person === null ? null : (index.get(p.person) ?? null);
    return [p.period, p.sec, p.type, p.side, person, p.home, p.away, p.num];
  });
  return { people: [...index.keys()], events, ...(flowOk ? {} : { flowOk }) };
}

export function decodePlays({ people, events }: EncodedPlays): Play[] {
  return events.map(([period, sec, type, side, person, home, away, num]) => ({
    period,
    sec,
    type,
    side,
    person: person === null ? null : people[person],
    home,
    away,
    num,
  }));
}
