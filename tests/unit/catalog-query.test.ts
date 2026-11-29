import { describe, expect, it } from 'vitest';

import { PAGE_SIZE, parseShopParams, shopHref } from '@/lib/catalog/query';

describe('parseShopParams', () => {
  it('defaults to popular, page 1', () => {
    expect(parseShopParams({})).toEqual({ sort: 'popular', page: 1, pageSize: PAGE_SIZE });
  });

  it('defaults to best match when searching', () => {
    expect(parseShopParams({ q: '  argentina ' })).toMatchObject({
      q: 'argentina',
      sort: 'relevance',
    });
  });

  it('converts taka in the URL to paisa', () => {
    expect(parseShopParams({ minPrice: '500', maxPrice: '1500' })).toMatchObject({
      minPrice: 50_000,
      maxPrice: 150_000,
    });
  });

  it('drops malformed values instead of failing', () => {
    const q = parseShopParams({
      sort: 'drop table',
      page: '-3',
      category: 'Not A Slug!',
      minPrice: '12.5',
      maxPrice: '99999999',
      sizes: 'M,<x>,XL',
      inStock: 'yes',
    });
    expect(q).toEqual({ sort: 'popular', page: 1, pageSize: PAGE_SIZE, sizes: 'M,XL' });
  });

  it('keeps valid slugs and the first value of repeated params', () => {
    expect(
      parseShopParams({ team: ['brazil', 'spain'], league: 'world-cup', inStock: 'true' }),
    ).toMatchObject({
      team: 'brazil',
      league: 'world-cup',
      inStock: 'true',
    });
  });

  it('caps the search term at 100 characters', () => {
    expect(parseShopParams({ q: 'a'.repeat(300) }).q).toHaveLength(100);
  });
});

describe('shopHref', () => {
  it('applies changes and resets the page', () => {
    expect(shopHref({ team: 'brazil', page: '3' }, { sort: 'newest' })).toBe(
      '/shop?team=brazil&sort=newest',
    );
  });

  it('removes keys set to undefined or empty', () => {
    expect(shopHref({ team: 'brazil', sizes: 'M' }, { team: undefined, sizes: '' })).toBe('/shop');
  });

  it('can set the page explicitly', () => {
    expect(shopHref({ q: 'kit' }, { page: '2' })).toBe('/shop?q=kit&page=2');
  });
});
