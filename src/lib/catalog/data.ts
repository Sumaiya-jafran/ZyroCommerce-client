import 'server-only';

import { cacheLife } from 'next/cache';

import { serverApi } from '@/lib/api/server';

import type { OfferPage, PublicOffer } from '@/lib/offers';

import type {
  CatalogFilters,
  FeaturedReview,
  ProductDetail,
  ProductPage,
  ProductQuery,
  ProductReviews,
  ShopInfo,
} from './types';

export class CatalogUnavailableError extends Error {
  constructor(what: string, status: number) {
    super(`Could not load ${what} (status ${String(status)})`);
    this.name = 'CatalogUnavailableError';
  }
}

/**
 * Catalogue reads for Server Components. Results are cached for about a minute per input, so a
 * busy product page does not call the API on every view. Callers render these inside <Suspense>
 * after `connection()`, so nothing is fetched at build time.
 */
export async function getProducts(query: ProductQuery): Promise<ProductPage> {
  'use cache';
  cacheLife('minutes');
  const { data, response } = await serverApi.GET('/catalog/products', { params: { query } });
  if (!data) throw new CatalogUnavailableError('products', response.status);
  return data;
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  'use cache';
  cacheLife('minutes');
  const { data, response } = await serverApi.GET('/catalog/products/{slug}', {
    params: { path: { slug } },
  });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new CatalogUnavailableError('product', response.status);
  return data;
}

/** Related products for a product page (FR-03). An empty list if they cannot be loaded. */
export async function getRelatedProducts(slug: string): Promise<ProductPage['items']> {
  'use cache';
  cacheLife('minutes');
  const { data } = await serverApi.GET('/catalog/products/{slug}/related', {
    params: { path: { slug } },
  });
  return data?.items ?? [];
}

export async function getFilters(): Promise<CatalogFilters> {
  'use cache';
  cacheLife('minutes');
  const { data, response } = await serverApi.GET('/catalog/filters');
  if (!data) throw new CatalogUnavailableError('filters', response.status);
  return data;
}

export async function getShopInfo(): Promise<ShopInfo> {
  'use cache';
  cacheLife('minutes');
  const { data, response } = await serverApi.GET('/shop/info');
  if (!data) throw new CatalogUnavailableError('shop details', response.status);
  return data;
}

export async function getSitemapProducts() {
  'use cache';
  cacheLife('hours');
  const { data, response } = await serverApi.GET('/catalog/sitemap');
  if (!data) throw new CatalogUnavailableError('sitemap', response.status);
  return data.products;
}

/** Divisions and districts for the homepage delivery estimate (upazilas are not needed there). */
export async function getPlaces() {
  'use cache';
  cacheLife('hours');
  const { data, response } = await serverApi.GET('/locations');
  if (!data) throw new CatalogUnavailableError('locations', response.status);
  return {
    divisions: data.divisions.map((d) => ({ id: d.id, name: d.name })),
    districts: data.districts.map((d) => ({ id: d.id, name: d.name, divisionId: d.divisionId })),
  };
}

/** Live offers for the announcement bar and homepage (A-97). Empty if they cannot be loaded. */
export async function getLiveOffers(): Promise<PublicOffer[]> {
  'use cache';
  cacheLife('minutes');
  const { data } = await serverApi.GET('/offers');
  return data?.items ?? [];
}

export async function getOfferPage(slug: string): Promise<OfferPage | null> {
  'use cache';
  cacheLife('minutes');
  const { data, response } = await serverApi.GET('/offers/{slug}', {
    params: { path: { slug } },
  });
  if (response.status === 404 || response.status === 400) return null;
  if (!data) throw new CatalogUnavailableError('offer', response.status);
  return data;
}

/** Approved reviews and the rating of a product (R2-5). Null if they cannot be loaded. */
export async function getProductReviews(slug: string): Promise<ProductReviews | null> {
  'use cache';
  cacheLife('minutes');
  const { data } = await serverApi.GET('/reviews/products/{slug}', {
    params: { path: { slug }, query: { page: 1 } },
  });
  return data ?? null;
}

/** Reviews staff picked for the homepage (R2-5). Empty if they cannot be loaded. */
export async function getFeaturedReviews(): Promise<FeaturedReview[]> {
  'use cache';
  cacheLife('minutes');
  const { data } = await serverApi.GET('/reviews/featured');
  return data?.items ?? [];
}
