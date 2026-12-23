/**
 * `fetch` with a time limit that also covers reading the answer. When time is up it fails the way a
 * lost connection does, so the app says "no connection" instead of waiting forever.
 *
 * A change that timed out may still have arrived. The app only ever repeats what is safe to repeat
 * (an upsert, or an id made on this device).
 */
export function withTimeout(request: typeof fetch, limit: (url: string, method: string) => number): typeof fetch {
  return async (input, init) => {
    const isRequest = input instanceof Request;
    const stop = new AbortController();
    const outer = init?.signal ?? (isRequest ? input.signal : null);
    const forward = () => stop.abort(outer?.reason);
    if (outer?.aborted) forward();
    outer?.addEventListener('abort', forward);
    let late = false;
    const timer = setTimeout(
      () => {
        late = true;
        stop.abort();
      },
      limit(isRequest ? input.url : String(input), init?.method ?? (isRequest ? input.method : 'GET')),
    );
    try {
      const response = await request(input, { ...init, signal: stop.signal });
      const body = await response.arrayBuffer();
      // These statuses may not have a body, not even an empty one (signing out answers 204).
      return new Response([204, 205, 304].includes(response.status) ? null : body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch (error) {
      if (!late) throw error;
      const lost = new TypeError('Failed to fetch');
      lost.name = 'AbortError'; // supabase-js doesn't repeat these
      throw lost;
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener('abort', forward);
    }
  };
}

const READ_MS = 20_000;
const SAVE_MS = 30_000;
const FILE_MS = 90_000;

/** 20 s for reading, 30 s for saving, 90 s for sending a picture. */
export function requestLimit(url: string, method: string): number {
  const verb = method.toUpperCase();
  if (verb === 'GET' || verb === 'HEAD') return READ_MS;
  if (/\/storage\/v1\/object\/(sign|list)\//.test(url) || /\/rpc\/list_locked_profiles/.test(url)) return READ_MS;
  if ((verb === 'POST' || verb === 'PUT') && /\/storage\/v1\/object\//.test(url)) return FILE_MS;
  return SAVE_MS;
}
