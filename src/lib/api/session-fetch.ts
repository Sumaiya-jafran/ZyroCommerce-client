/**
 * fetch wrapper for the browser API client. It handles the API's session protocol so pages
 * never have to:
 *
 * - adds the CSRF header (token from GET /auth/csrf) to POST, PUT, PATCH and DELETE;
 * - on 401 ACCESS_TOKEN_EXPIRED, refreshes the session once and retries the request;
 * - on 409 REFRESH_CONFLICT (another tab refreshed first) or 403 CSRF_FAILED, retries once.
 *
 * Only one refresh per session kind runs at a time, so parallel requests share it.
 */
type FetchLike = (input: Request) => Promise<Response>;

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const CSRF_HEADER = 'x-csrf-token';

async function errorCode(response: Response): Promise<string | undefined> {
  if (response.status !== 401 && response.status !== 403 && response.status !== 409)
    return undefined;
  try {
    const body = (await response.clone().json()) as { error?: { code?: unknown } };
    return typeof body.error?.code === 'string' ? body.error.code : undefined;
  } catch {
    return undefined;
  }
}

export function createSessionFetch(
  baseUrl: string,
  fetchImpl: FetchLike = (r) => fetch(r),
): FetchLike {
  const base = baseUrl.replace(/\/+$/, '');
  let csrfToken: Promise<string> | undefined;
  const refreshing = new Map<'customer' | 'admin', Promise<boolean>>();

  function loadCsrf(force = false): Promise<string> {
    if (force || csrfToken === undefined) {
      csrfToken = fetchImpl(new Request(`${base}/auth/csrf`, { credentials: 'include' }))
        .then(async (res) => {
          if (!res.ok) throw new Error(`CSRF token request failed (${String(res.status)})`);
          return ((await res.json()) as { csrfToken: string }).csrfToken;
        })
        .catch((error: unknown) => {
          csrfToken = undefined;
          throw error;
        });
    }
    return csrfToken;
  }

  async function withCsrf(request: Request, force = false): Promise<Request> {
    if (!UNSAFE.has(request.method.toUpperCase())) return request;
    const headers = new Headers(request.headers);
    headers.set(CSRF_HEADER, await loadCsrf(force));
    return new Request(request, { headers });
  }

  function kindOf(request: Request): 'customer' | 'admin' {
    return new URL(request.url).pathname.startsWith('/admin') ? 'admin' : 'customer';
  }

  function refresh(kind: 'customer' | 'admin'): Promise<boolean> {
    let pending = refreshing.get(kind);
    if (!pending) {
      const path = kind === 'admin' ? '/admin/auth/refresh' : '/auth/refresh';
      pending = (async () => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const req = await withCsrf(
            new Request(`${base}${path}`, { method: 'POST', credentials: 'include' }),
          );
          const res = await fetchImpl(req);
          if (res.ok) return true;
          // Another tab rotated the token a moment ago; its new cookie is already in the jar.
          if ((await errorCode(res)) !== 'REFRESH_CONFLICT') return false;
        }
        return false;
      })().finally(() => refreshing.delete(kind));
      refreshing.set(kind, pending);
    }
    return pending;
  }

  return async (input: Request): Promise<Response> => {
    const retryCopy = input.clone();
    let response = await fetchImpl(await withCsrf(input));
    const code = await errorCode(response);

    if (code === 'CSRF_FAILED') {
      response = await fetchImpl(await withCsrf(retryCopy, true));
    } else if (code === 'ACCESS_TOKEN_EXPIRED') {
      if (await refresh(kindOf(input))) response = await fetchImpl(await withCsrf(retryCopy));
    } else if (code === 'REFRESH_CONFLICT') {
      response = await fetchImpl(await withCsrf(retryCopy));
    }
    return response;
  };
}
