/**
 * Reads every row of a query, page by page. Supabase's API returns at most 1000 rows per request by
 * default (Settings → API → Max rows), so a single `.limit(5000)` silently stops at 1000. `page` builds
 * the query for one range; the query must have a stable order (e.g. by id). Stops at `max` rows.
 */
const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string; code?: string } | null }>;

export async function readAll<T>(page: (from: number, to: number) => Page<T>, max = 50_000): Promise<{ rows: T[]; error: string | null; truncated: boolean }> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await page(from, Math.min(from + PAGE, max) - 1);
    if (error) return { rows, error: error.message, truncated: false };
    rows.push(...(data ?? []));
    if (!data || data.length < Math.min(PAGE, max - from)) return { rows, error: null, truncated: false };
  }
  return { rows, error: null, truncated: true };
}
