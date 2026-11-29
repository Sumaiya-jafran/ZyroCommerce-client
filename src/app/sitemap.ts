import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { getSitemapProducts } from '@/lib/catalog/data';
import { SITE_URL } from '@/lib/site';

/** Built per request (cached for hours in getSitemapProducts) so the build never calls the API. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const products = await getSitemapProducts().catch(() => []);
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/shop`, changeFrequency: 'daily', priority: 0.8 },
    ...products.map((p) => ({
      url: `${SITE_URL}/products/${p.slug}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
}
