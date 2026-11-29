import type { paths } from '@/lib/api/schema';

type Json<P extends keyof paths, M extends 'get'> = paths[P][M] extends {
  responses: { 200: { content: { 'application/json': infer T } } };
}
  ? T
  : never;

export type ProductPage = Json<'/catalog/products', 'get'>;
export type ProductCard = ProductPage['items'][number];
export type ProductDetail = Json<'/catalog/products/{slug}', 'get'>;
export type CatalogFilters = Json<'/catalog/filters', 'get'>;
export type ShopInfo = Json<'/shop/info', 'get'>;
export type ProductQuery = NonNullable<paths['/catalog/products']['get']['parameters']['query']>;

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'relevance', label: 'Best match' },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]['value'];
