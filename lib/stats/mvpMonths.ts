/**
 * EuroLeague "MVP of the Month" counts a month as a set of ROUNDS, not dates:
 * October 2026-27 is rounds 1–9, although rounds 1 and 2 were played in
 * September. Regular season only.
 *
 * Source: the league's MVP of the Month announcements on euroleague.net
 * (October: rounds 1–9, TJ Shorts II; November: rounds 10–14, Nadir Hifi).
 * Months from December on are PROPOSED from the schedule (rounds by game
 * date: December 3–30 is rounds 15–20, ...). Check each one against the
 * league's announcement and set `confirmed` once it is published.
 */

export type MvpMonth = {
  /** URL key, "2026-10". */
  key: string;
  label: string;
  firstRound: number;
  lastRound: number;
  /** true once the league published the rounds of this month. */
  confirmed: boolean;
  /** The league's MVP of the Month, once announced. */
  winner?: { personCode: string; name: string };
};

export const MVP_MONTHS: MvpMonth[] = [
  {
    key: "2026-10",
    label: "October",
    firstRound: 1,
    lastRound: 9,
    confirmed: true,
    winner: { personCode: "012608", name: "TJ Shorts II" },
  },
  {
    key: "2026-11",
    label: "November",
    firstRound: 10,
    lastRound: 14,
    confirmed: true,
    winner: { personCode: "012640", name: "Nadir Hifi" },
  },
  { key: "2026-12", label: "December", firstRound: 15, lastRound: 20, confirmed: false },
  { key: "2027-01", label: "January", firstRound: 21, lastRound: 25, confirmed: false },
  { key: "2027-02", label: "February", firstRound: 26, lastRound: 28, confirmed: false },
  { key: "2027-03", label: "March", firstRound: 29, lastRound: 34, confirmed: false },
  { key: "2027-04", label: "April", firstRound: 35, lastRound: 38, confirmed: false },
];

export function findMvpMonth(key: string): MvpMonth | null {
  return MVP_MONTHS.find((m) => m.key === key) ?? null;
}

/** The month a regular-season round belongs to, or null outside the map. */
export function monthForRound(round: number, months = MVP_MONTHS): MvpMonth | null {
  return months.find((m) => round >= m.firstRound && round <= m.lastRound) ?? null;
}

export function roundCount(month: MvpMonth): number {
  return month.lastRound - month.firstRound + 1;
}

type Game = { round: number; phase: string; played: boolean };

/**
 * Rounds of a month with every game played ("complete") and with at least one
 * played ("started"); a round in progress counts as started, not complete.
 */
export function monthProgress(month: MvpMonth, schedule: Game[]) {
  let started = 0;
  let complete = 0;
  for (let r = month.firstRound; r <= month.lastRound; r++) {
    const games = schedule.filter((g) => g.phase === "RS" && g.round === r);
    const played = games.filter((g) => g.played).length;
    if (played > 0) started++;
    if (games.length > 0 && played === games.length) complete++;
  }
  return { started, complete, total: roundCount(month) };
}

export function roundsLabel(month: MvpMonth): string {
  return `Rounds ${month.firstRound}–${month.lastRound}`;
}

/** "Starts with round 15", "2 of 6 rounds so far (15–20)" or "Rounds 10–14, final". */
export function monthStatus(
  month: MvpMonth,
  progress: { started: number; complete: number; total: number },
): string {
  if (progress.started === 0) return `Starts with round ${month.firstRound}`;
  if (progress.complete === progress.total) return `${roundsLabel(month)}, final`;
  return `${progress.started} of ${progress.total} rounds so far (${month.firstRound}–${month.lastRound})`;
}

/** A warning while only one or two rounds are in, else null. */
export function earlyNote(progress: {
  started: number;
  complete: number;
  total: number;
}) {
  if (progress.started === 0 || progress.started > 2) return null;
  if (progress.complete === progress.total) return null;
  const rounds = progress.started === 1 ? "one round" : "two rounds";
  return `Based on ${rounds} only, so expect the order to change.`;
}

/**
 * The month the race is about: the latest month with a played game. Before
 * the season starts, the first month.
 */
export function currentMvpMonth(schedule: Game[], months = MVP_MONTHS): MvpMonth {
  let latest = months[0];
  for (const m of months) {
    if (monthProgress(m, schedule).started > 0) latest = m;
  }
  return latest;
}
