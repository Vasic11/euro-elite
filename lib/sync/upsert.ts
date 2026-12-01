/**
 * Upsert helpers that let Postgres tell the sync what really changed. Pure SQL
 * builders, no DB connection, so they are tested in upsert.test.ts.
 */
import { getTableColumns, getTableName, or, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

/** Bookkeeping column: refreshed on a real change, never a reason for one. */
const UPDATED_AT = "updatedAt";

/** Columns an upsert overwrites: all except the given keys. */
function updatedColumns<T extends PgTable>(table: T, except: string[]) {
  return Object.entries(getTableColumns(table)).filter(([key]) => !except.includes(key));
}

/**
 * `SET col = excluded.col` for every column except the given keys. `excluded`
 * is the row the INSERT tried to write, so an upsert overwrites the stored row
 * with fresh API data. `updated_at` is in it too and gets its default, now().
 */
export function setFromExcluded<T extends PgTable>(
  table: T,
  except: string[],
): Record<string, SQL> {
  return Object.fromEntries(
    updatedColumns(table, except).map(([key, column]) => [
      key,
      sql.raw(`excluded."${column.name}"`),
    ]),
  );
}

/**
 * `WHERE t.a IS DISTINCT FROM excluded.a OR t.b IS DISTINCT FROM ...` for the
 * same columns as `setFromExcluded`, minus `updated_at`. With it the conflict
 * update only runs when a value differs, so `RETURNING` lists exactly the rows
 * that were inserted or really changed. `IS DISTINCT FROM` treats two NULLs as
 * equal, unlike `<>`.
 */
export function changedWhere<T extends PgTable>(table: T, except: string[]): SQL {
  const tableName = getTableName(table);
  const conditions = updatedColumns(table, [...except, UPDATED_AT]).map(([, column]) =>
    sql.raw(`"${tableName}"."${column.name}" IS DISTINCT FROM excluded."${column.name}"`),
  );
  // No column to compare means nothing can change.
  return or(...conditions) ?? sql`false`;
}

/** `set` and `setWhere` for `onConflictDoUpdate`: overwrite only changed rows. */
export function upsertChanged<T extends PgTable>(table: T, except: string[]) {
  return { set: setFromExcluded(table, except), setWhere: changedWhere(table, except) };
}

/**
 * The sync marks cached pages stale only when it wrote something. A run that
 * failed halfway still counts: rows written before the failure are new data.
 */
export function shouldInvalidateCache(changedRows: number): boolean {
  return changedRows > 0;
}
