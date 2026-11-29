import type { NextConfig } from 'next';

const origin = (url: string | undefined) => (url ? new URL(url).origin : null);
const apiOrigin = origin(process.env.NEXT_PUBLIC_API_URL) ?? 'http://localhost:4000';
const mediaOrigin = origin(process.env.NEXT_PUBLIC_MEDIA_URL);
/** Sentry's ingest host comes from the DSN (Q-34); nothing is added when Sentry is off. */
const sentryOrigin = origin(process.env.NEXT_PUBLIC_SENTRY_DSN);
const isProduction = process.env.NODE_ENV === 'production';
/** HTTPS-only rules apply when the site itself is served over https (never on localhost). */
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://');

/**
 * Content Security Policy. Scripts and styles may only come from this site; Next.js needs inline
 * bootstrap scripts, and a nonce would make every page dynamic, so 'unsafe-inline' stays for
 * scripts (A-85). The API, photo and (when on) Sentry hosts are the only other places the page talks to.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  ['img-src', "'self'", 'data:', 'blob:', apiOrigin, mediaOrigin].filter(Boolean).join(' '),
  "font-src 'self' data:",
  ['connect-src', "'self'", apiOrigin, sentryOrigin].filter(Boolean).join(' '),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action 'self' ${apiOrigin}`,
  "object-src 'none'",
  ...(isHttps ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  ...(isHttps
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/**
 * Hosts whose product photos next/image may optimise: the API's /media folder, plus
 * NEXT_PUBLIC_MEDIA_URL when photos are served from elsewhere (a CDN or object storage, Q-27).
 * Read at build time.
 */
function mediaPatterns(): URL[] {
  const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  const patterns = [new URL(`${api.replace(/\/+$/, '')}/media/**`)];
  const media = process.env.NEXT_PUBLIC_MEDIA_URL;
  if (media) patterns.push(new URL(`${media.replace(/\/+$/, '')}/**`));
  return patterns;
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: mediaPatterns(),
    // Uploads are WebP already; the optimiser serves smaller sizes for phones.
    formats: ['image/avif', 'image/webp'],
  },
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: securityHeaders }]);
  },
};

export default nextConfig;
