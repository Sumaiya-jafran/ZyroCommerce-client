import type { paths } from '@/lib/api/schema';

export type Cart = paths['/cart']['get']['responses'][200]['content']['application/json'];
export type CartLine = Cart['lines'][number];
export type OrderView =
  paths['/orders/lookup']['post']['responses'][200]['content']['application/json'];
export type Locations = paths['/locations']['get']['responses'][200]['content']['application/json'];
export type SavedAddress =
  paths['/account/addresses']['get']['responses'][200]['content']['application/json']['addresses'][number];

export const LINE_ISSUE_TEXT: Record<NonNullable<CartLine['issue']>, string> = {
  UNAVAILABLE: 'No longer available. Please remove it.',
  OUT_OF_STOCK: 'Sold out. Please remove it.',
  NOT_ENOUGH_STOCK: 'We do not have that many. Please lower the quantity.',
};
