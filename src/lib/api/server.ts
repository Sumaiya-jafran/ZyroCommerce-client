import 'server-only';

import { publicEnv } from '@/lib/env';

import { createApiClient } from './client';

/**
 * For Server Components and Route Handlers. Inside Docker the API is reached on the private
 * network (API_INTERNAL_URL); otherwise the public origin is used.
 */
export const serverApi = createApiClient(
  process.env.API_INTERNAL_URL ?? publicEnv.NEXT_PUBLIC_API_URL,
);
