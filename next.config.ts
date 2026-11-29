import type { NextConfig } from 'next';

const securityHeaders = [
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
