import type { ProductQuery, SortValue } from './types';
import { SORT_OPTIONS } from './types';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SORTS = new Set<string>(SORT_OPTIONS.map((o) => o.value));
export const PAGE_SIZE = 24;

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function slug(value: string | string[] | undefined): string | undefined {
  const v = first(value);
  return v && SLUG.test(v) && v.length <= 120 ? v : undefined;
}

/** Taka in the URL (what shoppers type), paisa for the API. */
function taka(value: string | string[] | undefined): number | undefined {
  const v = first(value);
  if (!v || !/^\d{1,7}$/.test(v)) return undefined;
  return Number(v) * 100;
}

/**
 * Turns the shop page's URL into a safe API query. Anything unknown or malformed is dropped,
 * so a hand-edited URL shows results instead of an error.
 */
export function parseShopParams(params: Params): ProductQuery & { sort: SortValue; page: number } {
  const q = first(params.q)?.trim().slice(0, 100);
  const sortParam = first(params.sort);
  const sort: SortValue =
    sortParam && SORTS.has(sortParam) ? (sortParam as SortValue) : q ? 'relevance' : 'popular';
  const pageNumber = Number(first(params.page));
  const sizes = first(params.sizes)
    ?.split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Za-z0-9]{1,10}$/.test(s));
  const query: ProductQuery & { sort: SortValue; page: number } = {
    sort,
    page: Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 1000 ? pageNumber : 1,
    pageSize: PAGE_SIZE,
  };
  if (q) query.q = q;
  const category = slug(params.category);
  if (category) query.category = category;
  const league = slug(params.league);
  if (league) query.league = league;
  const team = slug(params.team);
  if (team) query.team = team;
  const brand = slug(params.brand);
  if (brand) query.brand = brand;
  if (sizes && sizes.length > 0) query.sizes = sizes.join(',');
  const colour = first(params.colour)?.trim();
  if (colour && /^[\p{L}\p{N} '/-]{1,40}$/u.test(colour)) query.colour = colour;
  const minPrice = taka(params.minPrice);
  if (minPrice !== undefined) query.minPrice = minPrice;
  const maxPrice = taka(params.maxPrice);
  if (maxPrice !== undefined) query.maxPrice = maxPrice;
  if (first(params.inStock) === 'true') query.inStock = 'true';
  return query;
}

/** Builds a shop URL from the current params with some values changed (undefined removes). */
export function shopHref(current: Params, changes: Record<string, string | undefined>): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = first(value);
    if (v !== undefined && key !== 'page') next.set(key, v);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === '') next.delete(key);
    else next.set(key, value);
  }
  const query = next.toString();
  return query ? `/shop?${query}` : '/shop';
}
