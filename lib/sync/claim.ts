/**
 * One sync at a time. Vercel Schedules may start two runs together (a slow
 * run overlapping the next, or the same run delivered twice), so the run
 * claims the single `running` row allowed by the partial unique index
 * `sync_runs_one_running`. Pure: the SQL lives in run.ts, tested in claim.test.ts.
 */

/**
 * A `running` row older than this belongs to a run that died: Vercel stops
 * the function at maxDuration (300 s), so a live run is never older.
 */
export const STALE_RUN_MS = 5 * 60 * 1000;

/** Start time before which a `running` row is stale and may be marked failed. */
export function staleRunCutoff(now: Date): Date {
  return new Date(now.getTime() - STALE_RUN_MS);
}

export type Claim = { runId: number } | { skipped: "overlap" };

/**
 * The result of `INSERT … ON CONFLICT DO NOTHING RETURNING id`: no row means
 * another run holds the `running` row, so this one stops.
 */
export function claimResult(rows: { id: number }[]): Claim {
  return rows.length > 0 ? { runId: rows[0].id } : { skipped: "overlap" };
}
