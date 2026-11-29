import { z } from 'zod';

const PublicEnvSchema = z.object({
  /** Browser-facing API origin. Inlined into the bundle at build time (Next.js NEXT_PUBLIC_ rule). */
  NEXT_PUBLIC_API_URL: z.url({ protocol: /^https?$/ }),
});

export type PublicEnv = z.infer<typeof PublicEnvSchema>;

const DEV_API_URL = 'http://localhost:4000';

export function parsePublicEnv(source: {
  NEXT_PUBLIC_API_URL: string | undefined;
  NODE_ENV: string | undefined;
}): PublicEnv {
  const value =
    source.NEXT_PUBLIC_API_URL ?? (source.NODE_ENV === 'production' ? undefined : DEV_API_URL);
  const result = PublicEnvSchema.safeParse({ NEXT_PUBLIC_API_URL: value });
  if (!result.success) {
    throw new Error(
      'Invalid NEXT_PUBLIC_API_URL: set it to the API origin, e.g. https://api.example.com',
    );
  }
  const url = new URL(result.data.NEXT_PUBLIC_API_URL);
  // A production build may point at http://localhost (docker compose on one machine); any other host needs https.
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (source.NODE_ENV === 'production' && url.protocol !== 'https:' && !local) {
    throw new Error('NEXT_PUBLIC_API_URL must use https in production');
  }
  return result.data;
}

// Each variable is referenced by its full name so Next.js can inline it.
export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NODE_ENV: process.env.NODE_ENV,
});
