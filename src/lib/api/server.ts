import 'server-only';

import { publicEnv } from '@/lib/env';

import { createApiClient } from './client';

const internal = process.env.API_INTERNAL_URL?.trim();

/**
 * For Server Components and Route Handlers. When the API is reachable on a private network
 * (API_INTERNAL_URL) that address is used; otherwise the public origin. An empty value (as in
 * .env.example) counts as unset.
 */
export const serverApi = createApiClient(
  internal === undefined || internal === '' ? publicEnv.NEXT_PUBLIC_API_URL : internal,
);
