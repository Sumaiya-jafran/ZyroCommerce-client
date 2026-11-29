import type { ProductCard, ShopInfo } from './types';

/**
 * Delivery fee for a district, the same rule the API uses at checkout (A-15): the district's own
 * rules win over the default rule, and the rule with the highest minimum order value that the
 * order reaches applies. Free at or above the threshold. Null when no rule applies. Display only:
 * checkout always charges the server's figure.
 */
export function estimateDeliveryFee(
  orderValue: number,
  districtId: number,
  info: Pick<ShopInfo, 'rules' | 'freeDeliveryThreshold'>,
): number | null {
  if (info.freeDeliveryThreshold !== null && orderValue >= info.freeDeliveryThreshold) return 0;
  const own = info.rules.filter((r) => r.districtId === districtId);
  const candidates = own.length > 0 ? own : info.rules.filter((r) => r.districtId === null);
  const reached = candidates
    .filter((r) => orderValue >= r.minOrderValue)
    .sort((a, b) => b.minOrderValue - a.minOrderValue);
  return reached[0]?.fee ?? null;
}

const CREST_COLOURS = [
  ['#0F3D2E', '#E6F46A'],
  ['#1F4E9C', '#FFFFFF'],
  ['#B3261E', '#1A1A1A'],
  ['#3B2A63', '#F2C200'],
  ['#B5541F', '#14213D'],
  ['#006A4E', '#D21034'],
  ['#14213D', '#75AADB'],
  ['#5A5C63', '#FF6B3D'],
] as const;

/** Two stable colours per team for its round badge; the same name always gets the same pair. */
export function crestColours(name: string): readonly [string, string] {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CREST_COLOURS[hash % CREST_COLOURS.length] ?? CREST_COLOURS[0];
}

/** Up to three letters for a badge: "Real Madrid" -> "RM", "Argentina" -> "ARG". */
export function monogram(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return (words[0] ?? '').slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export type StockLevel = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

/** One line about a product's stock, from its sizes. */
export function stockSummary(card: Pick<ProductCard, 'inStock' | 'sizes'>): {
  level: StockLevel;
  text: string;
  short: string;
} {
  if (!card.inStock) return { level: 'OUT_OF_STOCK', text: 'Out of stock', short: 'Sold out' };
  const open = card.sizes.filter((s) => s.stock !== 'OUT_OF_STOCK');
  const low = open.length > 0 && open.every((s) => s.stock === 'LOW_STOCK');
  if (low || open.length <= 2) {
    return { level: 'LOW_STOCK', text: 'Low stock: few sizes left', short: 'Low stock' };
  }
  return { level: 'IN_STOCK', text: 'In stock', short: 'In stock' };
}

export const STOCK_COLOUR: Record<StockLevel, string> = {
  IN_STOCK: '#0E7A4F',
  LOW_STOCK: '#B54708',
  OUT_OF_STOCK: '#B3261E',
};

/** Percent off, rounded, for a sale badge. */
export function percentOff(price: number, originalPrice: number): number {
  if (originalPrice <= 0 || price >= originalPrice) return 0;
  return Math.round((1 - price / originalPrice) * 100);
}

/** Sample jersey pictures from the design, used only when a product has no photo yet. */
const FALLBACK_FRONTS = [
  '/demo/twelfth/buriganga-home.webp',
  '/demo/twelfth/padma-home.webp',
  '/demo/twelfth/karnaphuli-home.webp',
  '/demo/twelfth/teesta-home.webp',
  '/demo/twelfth/buriganga-away.webp',
  '/demo/twelfth/padma-third.webp',
  '/demo/twelfth/retro-94.webp',
] as const;

export function fallbackImage(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_FRONTS[hash % FALLBACK_FRONTS.length] ?? FALLBACK_FRONTS[0];
}
