/** An answer from the sign-in server itself that says no: an error code inside JSON. */
async function isRefusal(response: Response): Promise<boolean> {
  if (![400, 401, 403].includes(response.status)) return false;
  try {
    const body = (await response.clone().json()) as Record<string, unknown> | null;
    return [body?.error_code, body?.code, body?.error].some((code) => typeof code === 'string' && code !== '');
  } catch {
    return false;
  }
}

async function isNewSession(response: Response): Promise<boolean> {
  try {
    return response.ok && typeof ((await response.clone().json()) as { access_token?: unknown } | null)?.access_token === 'string';
  } catch {
    return false;
  }
}

/**
 * Keeps people signed in. supabase-js ends a session when renewing it is answered with almost any
 * error. Only a clear refusal may do that. A busy server, a server error or a Wi-Fi login page
 * counts as "no connection", and the session is tried again later.
 */
export function keepSession(request: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await request(input, init);
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes('grant_type=refresh_token')) return response;
    if ((await isNewSession(response)) || (await isRefusal(response))) return response;
    throw new TypeError('Failed to fetch');
  };
}

/**
 * Data is only ever asked for as the signed-in person. While a session can't be renewed (offline),
 * supabase-js falls back to the public key, and the database would answer "no rows", which looks
 * like an empty account. That request counts as "no connection" instead.
 */
export function onlySignedIn(request: typeof fetch, publicKey: string): typeof fetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (/\/(rest|storage)\/v1\//.test(url)) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const token = headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
      if (!token || token === publicKey) throw new TypeError('Failed to fetch');
    }
    return request(input, init);
  };
}
