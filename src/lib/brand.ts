import { SHOP_NAME } from './site';

/** Shop name used until the shop settings load (or when the API cannot be reached). */
export const DEFAULT_SHOP_NAME = SHOP_NAME;

/** Two letters for the round logo mark: the capitals of the shop name ("ZyroCommerce" -> "ZC"). */
export function logoMark(name: string): string {
  const caps = name.match(/\p{Lu}/gu) ?? [];
  return (caps.length >= 2 ? caps.slice(0, 2).join('') : name.slice(0, 2)).toUpperCase();
}
