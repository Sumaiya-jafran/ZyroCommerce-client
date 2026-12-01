import type { paths } from '@/lib/api/schema';

export type Cart = paths['/cart']['get']['responses'][200]['content']['application/json'];
export type CartLine = Cart['lines'][number];
export type OrderView =
  paths['/orders/lookup']['post']['responses'][200]['content']['application/json'];
export type Locations = paths['/locations']['get']['responses'][200]['content']['application/json'];
export type SavedAddress =
  paths['/account/addresses']['get']['responses'][200]['content']['application/json']['addresses'][number];

export type PrintRequest = NonNullable<
  NonNullable<paths['/cart/items']['post']['requestBody']>['content']['application/json']['print']
>;
export type LinePrint = NonNullable<CartLine['print']>;

/** "MESSI 10", "MESSI" or "10": how a print reads on a line (R2-3). */
export function printText(print: { name: string | null; number: number | null } | null): string {
  if (!print) return '';
  return [print.name, print.number === null ? null : String(print.number)]
    .filter((part) => part !== null)
    .join(' ');
}

export const LINE_ISSUE_TEXT: Record<NonNullable<CartLine['issue']>, string> = {
  UNAVAILABLE: 'No longer available. Please remove it.',
  OUT_OF_STOCK: 'Sold out. Please remove it.',
  NOT_ENOUGH_STOCK: 'We do not have that many. Please lower the quantity.',
  PRINT_UNAVAILABLE: 'This print is no longer offered. Please remove it and add the jersey again.',
};
