/**
 * The storefront's public origin, for canonical URLs, the sitemap and structured data.
 * Set NEXT_PUBLIC_SITE_URL in every deployed environment; it falls back to localhost for development.
 */
export function parseSiteUrl(value: string | undefined): string {
  if (value === undefined || value === '') return 'http://localhost:3000';
  const url = new URL(value);
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error('NEXT_PUBLIC_SITE_URL must be http(s)');
  return url.origin;
}

export const SITE_URL = parseSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const SHOP_NAME = 'ZyroCommerce';
