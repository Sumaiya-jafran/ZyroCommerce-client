import createClient, { type Client } from 'openapi-fetch';

import type { paths } from './schema';

export type ApiClient = Client<paths>;

/**
 * Typed API client generated from the server's OpenAPI document (`npm run api:types`).
 * Cookies are sent so the API can authenticate the user; the API, not this app, enforces permissions.
 */
export function createApiClient(baseUrl: string, fetchImpl?: typeof fetch): ApiClient {
  return createClient<paths>({
    baseUrl,
    credentials: 'include',
    headers: { Accept: 'application/json' },
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });
}
