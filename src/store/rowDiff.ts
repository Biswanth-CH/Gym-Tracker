/** Same value, however it travelled: numeric columns come as text in one place and as a number in another. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a == null || b == null) return (a ?? null) === (b ?? null);
  if (typeof a === 'object' && typeof b === 'object') {
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every((key) => same(left[key], right[key]));
  }
  if (typeof a === 'number' || typeof b === 'number') return a !== '' && b !== '' && Number(a) === Number(b);
  return false;
}

/**
 * The rows to store after a read. Rows that didn't change stay the same objects, and a list without
 * any change stays the same list, so nothing on screen renders again.
 */
export function keepRows<T>(current: readonly T[], next: T[]): T[] {
  const idOf = (row: T) => (typeof row === 'object' && row !== null ? (row as { id?: unknown }).id : row);
  const known = new Map(current.map((row) => [idOf(row), row]));
  const kept = next.map((row) => {
    const before = known.get(idOf(row));
    return before !== undefined && same(before, row) ? before : row;
  });
  return kept.length === current.length && kept.every((row, index) => row === current[index]) ? (current as T[]) : kept;
}

/** True when a Realtime change is already in the store (this device made it). */
export function isKnownChange(change: { eventType: string; new?: unknown; old?: unknown; errors?: unknown }, rows: readonly { id: string }[]): boolean {
  if (Array.isArray(change.errors) && change.errors.length > 0) return false;
  if (change.eventType === 'DELETE') {
    const id = (change.old as { id?: unknown } | undefined)?.id;
    return typeof id === 'string' && !rows.some((row) => row.id === id);
  }
  const fresh = (change.new ?? {}) as Record<string, unknown>;
  const row = rows.find((candidate) => candidate.id === fresh.id) as Record<string, unknown> | undefined;
  return row !== undefined && Object.keys(row).every((column) => column in fresh && same(row[column], fresh[column]));
}
