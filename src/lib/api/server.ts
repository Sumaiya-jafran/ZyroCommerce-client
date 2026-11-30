import 'server-only';

import { publicEnv } from '@/lib/env';

import { createApiClient } from './client';

/**
 * For Server Components and Route Handlers. When the API is reachable on a private network
 * (API_INTERNAL_URL) that address is used; otherwise the public origin.
 */
export const serverApi = createApiClient(
  process.env.API_INTERNAL_URL ?? publicEnv.NEXT_PUBLIC_API_URL,
);
