import { publicEnv } from '@/lib/env';

import { createApiClient } from './client';

/** For Client Components: calls the public API origin from the browser. */
export const browserApi = createApiClient(publicEnv.NEXT_PUBLIC_API_URL);
