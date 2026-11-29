import { publicEnv } from '@/lib/env';

import { createApiClient } from './client';
import { createSessionFetch } from './session-fetch';

/** For Client Components: calls the public API from the browser, with CSRF and session refresh. */
export const browserApi = createApiClient(
  publicEnv.NEXT_PUBLIC_API_URL,
  createSessionFetch(publicEnv.NEXT_PUBLIC_API_URL) as typeof fetch,
);

/** Full URL of an API route, for plain links such as the Google sign-in button. */
export function apiUrl(path: string): string {
  return `${publicEnv.NEXT_PUBLIC_API_URL.replace(/\/+$/, '')}${path}`;
}
