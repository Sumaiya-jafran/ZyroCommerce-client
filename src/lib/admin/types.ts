import type { paths } from '@/lib/api/schema';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type AdminProduct = Json<paths['/admin/catalog/products/{id}']['get']['responses'][200]>;
export type AdminVariant = AdminProduct['variants'][number];
export type AdminImage = AdminProduct['images'][number];
export type AdminProductList = Json<paths['/admin/catalog/products']['get']['responses'][200]>;
export type AdminProductRow = AdminProductList['items'][number];
export type CatalogReference = Json<paths['/admin/catalog/reference']['get']['responses'][200]>;
export type StockAttention = Json<paths['/admin/inventory/attention']['get']['responses'][200]>;
export type StockRow = StockAttention['lowStock'][number];
export type Movement = Json<
  paths['/admin/inventory/variants/{id}/movements']['get']['responses'][200]
>['items'][number];
export type ProductStatus = AdminProduct['status'];

export const STATUS_TEXT: Record<ProductStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};
