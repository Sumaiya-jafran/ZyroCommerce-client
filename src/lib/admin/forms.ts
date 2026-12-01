/**
 * Pure helpers for the admin product forms: they check what the person typed and turn it into
 * API request bodies. The API validates everything again; these only give faster, clearer errors.
 */
import type { AdminProduct, AdminVariant } from './types';

const TAKA = /^\d{1,6}(\.\d{1,2})?$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU = /^[A-Z0-9][A-Z0-9-]{1,63}$/;

type Result<T> = { error: string } | { body: T };

/** "1,250.50" or "1250" taka -> paisa. null for blank, undefined for anything that is not an amount. */
export function parseTaka(value: string): number | null | undefined {
  const v = value.trim().replace(/,/g, '');
  if (v === '') return null;
  if (!TAKA.test(v)) return undefined;
  return Math.round(Number(v) * 100);
}

/** Paisa -> a taka string for an input box (no symbol or separators). */
export function takaInput(paisa: number | null | undefined): string {
  if (paisa === null || paisa === undefined) return '';
  return paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2);
}

function wholeNumber(value: string, max: number): number | null | undefined {
  const v = value.trim();
  if (v === '') return null;
  if (!/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return n <= max ? n : undefined;
}

export interface ProductForm {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  leagueId: string;
  teamId: string;
  brandId: string;
  sizeChartId: string;
  originalPrice: string;
  salePrice: string;
  /** Name and number printing (R2-3). */
  printEnabled: boolean;
  printPrice: string;
  printNameMax: string;
  printNumberMax: string;
  seoTitle: string;
  seoDescription: string;
}

export const EMPTY_PRODUCT_FORM: ProductForm = {
  name: '',
  slug: '',
  description: '',
  categoryId: '',
  leagueId: '',
  teamId: '',
  brandId: '',
  sizeChartId: '',
  originalPrice: '',
  salePrice: '',
  printEnabled: false,
  printPrice: '',
  printNameMax: '12',
  printNumberMax: '99',
  seoTitle: '',
  seoDescription: '',
};

export function productToForm(p: AdminProduct): ProductForm {
  return {
    name: p.name,
    slug: p.slug,
    description: p.description,
    categoryId: p.category.id,
    leagueId: p.league?.id ?? '',
    teamId: p.team?.id ?? '',
    brandId: p.brand?.id ?? '',
    sizeChartId: p.sizeChart?.id ?? '',
    originalPrice: takaInput(p.originalPrice),
    salePrice: takaInput(p.salePrice),
    printEnabled: p.printEnabled,
    printPrice: p.printPrice === 0 ? '' : takaInput(p.printPrice),
    printNameMax: String(p.printNameMax),
    printNumberMax: String(p.printNumberMax),
    seoTitle: p.seoTitle ?? '',
    seoDescription: p.seoDescription ?? '',
  };
}

export interface ProductBody {
  name: string;
  slug?: string;
  description: string;
  categoryId: string;
  leagueId: string | null;
  teamId: string | null;
  brandId: string | null;
  sizeChartId: string | null;
  originalPrice: number;
  salePrice: number | null;
  printEnabled: boolean;
  printPrice: number;
  printNameMax: number;
  printNumberMax: number;
  seoTitle: string | null;
  seoDescription: string | null;
}

const orNull = (v: string) => (v.trim() === '' ? null : v.trim());

export function buildProductBody(form: ProductForm): Result<ProductBody> {
  const name = form.name.trim();
  if (name.length < 2) return { error: 'Enter a product name (at least 2 characters).' };
  if (form.description.trim() === '') return { error: 'Enter a description.' };
  if (form.categoryId === '') return { error: 'Choose a category.' };
  const slug = form.slug.trim().toLowerCase();
  if (slug !== '' && !SLUG.test(slug)) {
    return { error: 'The web address can use lower-case letters, numbers and hyphens only.' };
  }
  const originalPrice = parseTaka(form.originalPrice);
  if (originalPrice === null || originalPrice === undefined || originalPrice === 0) {
    return { error: 'Enter the regular price in taka.' };
  }
  const salePrice = parseTaka(form.salePrice);
  if (salePrice === undefined) return { error: 'The sale price must be an amount in taka.' };
  if (salePrice !== null && salePrice > originalPrice) {
    return { error: 'The sale price cannot be higher than the regular price.' };
  }
  const printPrice = parseTaka(form.printPrice);
  if (printPrice === undefined) return { error: 'The printing price must be an amount in taka.' };
  if (form.printEnabled && (printPrice === null || printPrice === 0)) {
    return { error: 'Enter the printing price in taka, or switch printing off.' };
  }
  const printNameMax = wholeNumber(form.printNameMax, 20);
  if (printNameMax === null || printNameMax === undefined || printNameMax < 1) {
    return { error: 'The longest printed name must be 1 to 20 characters.' };
  }
  const printNumberMax = wholeNumber(form.printNumberMax, 99);
  if (printNumberMax === null || printNumberMax === undefined) {
    return { error: 'The highest printed number must be 0 to 99.' };
  }
  if (form.seoTitle.trim().length > 70)
    return { error: 'The search title can be up to 70 characters.' };
  if (form.seoDescription.trim().length > 160) {
    return { error: 'The search description can be up to 160 characters.' };
  }
  return {
    body: {
      name,
      ...(slug === '' ? {} : { slug }),
      description: form.description.trim(),
      categoryId: form.categoryId,
      leagueId: orNull(form.leagueId),
      teamId: orNull(form.teamId),
      brandId: orNull(form.brandId),
      sizeChartId: orNull(form.sizeChartId),
      originalPrice,
      salePrice,
      printEnabled: form.printEnabled,
      printPrice: printPrice ?? 0,
      printNameMax,
      printNumberMax,
      seoTitle: orNull(form.seoTitle),
      seoDescription: orNull(form.seoDescription),
    },
  };
}

export interface VariantForm {
  size: string;
  colour: string;
  sku: string;
  price: string;
  lowStockThreshold: string;
  initialStock: string;
}

export const EMPTY_VARIANT_FORM: VariantForm = {
  size: '',
  colour: '',
  sku: '',
  price: '',
  lowStockThreshold: '',
  initialStock: '',
};

export function variantToForm(v: AdminVariant): VariantForm {
  return {
    size: v.size,
    colour: v.colour,
    sku: v.sku,
    price: takaInput(v.price),
    lowStockThreshold: v.lowStockThreshold === null ? '' : String(v.lowStockThreshold),
    initialStock: '',
  };
}

export interface VariantBody {
  size: string;
  colour: string;
  sku: string;
  price: number | null;
  lowStockThreshold: number | null;
  initialStock?: number;
}

/** Suggests a SKU from the product's web address, size and colour, e.g. "ARG-HOME-24-M-BLUE". */
export function suggestSku(slug: string, size: string, colour: string): string {
  return [slug, size, colour]
    .map((part) =>
      part
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter(Boolean)
    .join('-')
    .slice(0, 64);
}

export function buildVariantBody(form: VariantForm, withStock: boolean): Result<VariantBody> {
  const size = form.size.trim();
  const colour = form.colour.trim();
  if (size === '' || size.length > 10) return { error: 'Enter a size (up to 10 characters).' };
  if (colour === '') return { error: 'Enter a colour.' };
  const sku = form.sku.trim().toUpperCase();
  if (!SKU.test(sku)) return { error: 'The SKU can use letters, numbers and hyphens (2 to 64).' };
  const price = parseTaka(form.price);
  if (price === undefined || price === 0) {
    return { error: 'The size price must be an amount in taka, or left blank.' };
  }
  const lowStockThreshold = wholeNumber(form.lowStockThreshold, 1000);
  if (lowStockThreshold === undefined) {
    return { error: 'The low-stock level must be a whole number up to 1000, or left blank.' };
  }
  const body: VariantBody = { size, colour, sku, price, lowStockThreshold };
  if (withStock) {
    const initialStock = wholeNumber(form.initialStock, 100_000);
    if (initialStock === undefined) return { error: 'Opening stock must be a whole number.' };
    if (initialStock) body.initialStock = initialStock;
  }
  return { body };
}

/** Returns a copy of the list with the item at `index` moved by `delta` places (clamped). */
export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
  const target = Math.min(Math.max(index + delta, 0), list.length - 1);
  const copy = [...list];
  if (index < 0 || index >= list.length || target === index) return copy;
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item as T);
  return copy;
}

export const ADJUST_REASONS = {
  RESTOCK: { label: 'New stock arrived', direction: 1 },
  ADJUSTMENT_UP: { label: 'Count correction (more)', direction: 1 },
  ADJUSTMENT_DOWN: { label: 'Count correction (fewer)', direction: -1 },
  DAMAGE: { label: 'Damaged', direction: -1 },
  LOSS: { label: 'Lost or stolen', direction: -1 },
} as const;
export type AdjustReason = keyof typeof ADJUST_REASONS;

export function buildAdjustBody(
  qty: string,
  reason: AdjustReason,
  note: string,
  currentStock: number,
): Result<{ qty: number; reason: AdjustReason; note: string }> {
  const n = wholeNumber(qty, 100_000);
  if (n === null || n === undefined || n === 0) return { error: 'Enter how many units.' };
  if (ADJUST_REASONS[reason].direction < 0 && n > currentStock) {
    return { error: `Only ${String(currentStock)} in stock, so you cannot remove ${String(n)}.` };
  }
  if (note.trim().length < 3) return { error: 'Add a short note explaining the change.' };
  return { body: { qty: n, reason, note: note.trim() } };
}
