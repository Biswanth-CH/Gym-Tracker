import { getSupabase } from '../../lib/supabaseClient';
import { ensureOk, isMissingColumnError } from './cloudErrors';
import { columnsOf, dropNewerColumns, orderOf, type CloudTable } from './tables';

/** Supabase returns at most 1000 rows per request; read every page. */
const PAGE_SIZE = 1000;

export interface RowFilter {
  column: string;
  op: 'eq' | 'gte' | 'lt';
  value: string;
}

/**
 * Reads every row of a table the signed-in user can see. RLS restricts the
 * result to the account's own profiles, so no owner filter is needed here.
 */
export async function fetchAllRows<T>(table: CloudTable, filters: RowFilter[] = []): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const result = await withColumns(table, (columns) => {
      let query = getSupabase().from(table).select(columns);
      for (const filter of filters) query = query.filter(filter.column, filter.op, filter.value);
      return query.order(orderOf(table)).range(from, from + PAGE_SIZE - 1);
    });
    const page = ensureOk(result, `Could not load ${table.replace(/_/g, ' ')}.`) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

/** Runs a request with the table's columns; once more without the newer ones if the database lacks them. */
export async function withColumns<R extends { error: unknown }>(table: CloudTable, run: (columns: string) => PromiseLike<R>): Promise<R> {
  const result = await run(columnsOf(table));
  if (result.error && isMissingColumnError(result.error) && dropNewerColumns(table)) return run(columnsOf(table));
  return result;
}

/** Insert-or-update one row on its natural key; returns the stored row. */
export async function upsertRow<T>(table: CloudTable, row: Record<string, unknown>, onConflict: string, fallback: string): Promise<T> {
  const data = ensureOk(await getSupabase().from(table).upsert(row, { onConflict }).select(columnsOf(table)), fallback) as unknown as T[];
  if (!data || data.length === 0) throw new Error(fallback);
  return data[0];
}
