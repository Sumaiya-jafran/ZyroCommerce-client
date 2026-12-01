import { describe, expect, it } from 'vitest';

import { skipOptimiser } from '@/components/catalog/product-image';
import {
  buildAdjustBody,
  buildProductBody,
  buildVariantBody,
  EMPTY_PRODUCT_FORM,
  EMPTY_VARIANT_FORM,
  moveItem,
  parseTaka,
  suggestSku,
  takaInput,
} from '@/lib/admin/forms';

const product = {
  ...EMPTY_PRODUCT_FORM,
  name: 'Riverside Rovers Home 2026',
  description: 'Breathable home shirt.',
  categoryId: '0190f6a8-0000-7000-8000-000000000001',
  originalPrice: '1,800',
};

describe('taka amounts', () => {
  it('parses whole and decimal taka into paisa', () => {
    expect(parseTaka('1800')).toBe(180_000);
    expect(parseTaka('1,250.50')).toBe(125_050);
    expect(parseTaka('  ')).toBeNull();
    expect(parseTaka('12.345')).toBeUndefined();
    expect(parseTaka('-5')).toBeUndefined();
    expect(parseTaka('abc')).toBeUndefined();
  });

  it('formats paisa back for an input box', () => {
    expect(takaInput(180_000)).toBe('1800');
    expect(takaInput(125_050)).toBe('1250.50');
    expect(takaInput(null)).toBe('');
  });
});

describe('buildProductBody', () => {
  it('builds a body with paisa prices and nulls for blank choices', () => {
    const result = buildProductBody({ ...product, salePrice: '1500' });
    expect(result).toEqual({
      body: expect.objectContaining({
        name: 'Riverside Rovers Home 2026',
        originalPrice: 180_000,
        salePrice: 150_000,
        teamId: null,
        seoTitle: null,
      }) as unknown,
    });
    expect('body' in result && 'slug' in result.body).toBe(false);
  });

  it('rejects a sale price above the regular price, a bad slug and a missing category', () => {
    expect(buildProductBody({ ...product, salePrice: '1900' })).toHaveProperty('error');
    expect(buildProductBody({ ...product, slug: 'Bad Slug' })).toHaveProperty('error');
    expect(buildProductBody({ ...product, categoryId: '' })).toHaveProperty('error');
    expect(buildProductBody({ ...product, originalPrice: '0' })).toHaveProperty('error');
  });

  it('sends the printing settings and checks their limits (R2-3)', () => {
    const on = { ...product, printEnabled: true, printPrice: '300', printNameMax: '10' };
    expect(buildProductBody(on)).toEqual({
      body: expect.objectContaining({
        printEnabled: true,
        printPrice: 30_000,
        printNameMax: 10,
        printNumberMax: 99,
      }) as unknown,
    });
    expect(buildProductBody({ ...on, printPrice: '' })).toHaveProperty('error');
    expect(buildProductBody({ ...on, printNameMax: '21' })).toHaveProperty('error');
    expect(buildProductBody({ ...on, printNumberMax: '100' })).toHaveProperty('error');
    expect(buildProductBody(product)).toEqual({
      body: expect.objectContaining({ printEnabled: false, printPrice: 0 }) as unknown,
    });
  });
});

describe('sizes', () => {
  it('suggests an upper-case SKU from the web address, size and colour', () => {
    expect(suggestSku('riverside-rovers-home', 'XL', 'Sky blue')).toBe(
      'RIVERSIDE-ROVERS-HOME-XL-SKY-BLUE',
    );
  });

  it('builds a size body, with opening stock only when allowed', () => {
    const form = {
      ...EMPTY_VARIANT_FORM,
      size: 'M',
      colour: 'Blue',
      sku: 'rr-m',
      initialStock: '5',
    };
    expect(buildVariantBody(form, true)).toEqual({
      body: {
        size: 'M',
        colour: 'Blue',
        sku: 'RR-M',
        price: null,
        lowStockThreshold: null,
        initialStock: 5,
      },
    });
    expect(buildVariantBody(form, false)).toEqual({
      body: { size: 'M', colour: 'Blue', sku: 'RR-M', price: null, lowStockThreshold: null },
    });
    expect(buildVariantBody({ ...form, sku: 'bad sku!' }, false)).toHaveProperty('error');
    expect(buildVariantBody({ ...form, lowStockThreshold: '2.5' }, false)).toHaveProperty('error');
  });
});

describe('stock changes', () => {
  it('needs units and a note, and cannot remove more than there is', () => {
    expect(buildAdjustBody('4', 'RESTOCK', 'Invoice 112', 0)).toEqual({
      body: { qty: 4, reason: 'RESTOCK', note: 'Invoice 112' },
    });
    expect(buildAdjustBody('4', 'DAMAGE', 'Torn seam', 3)).toHaveProperty('error');
    expect(buildAdjustBody('0', 'RESTOCK', 'Invoice', 0)).toHaveProperty('error');
    expect(buildAdjustBody('2', 'LOSS', 'x', 5)).toHaveProperty('error');
  });
});

describe('moveItem', () => {
  it('moves within bounds and leaves the input alone', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(list, 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(list, 0, -1)).toEqual(['a', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c']);
  });
});

describe('skipOptimiser', () => {
  it('skips SVGs and photos served from this machine, not real hosts', () => {
    expect(skipOptimiser('/demo/jersey.svg')).toBe(true);
    expect(skipOptimiser('http://localhost:4000/media/products/a.webp')).toBe(true);
    expect(skipOptimiser('https://api.example.com/media/products/a.webp')).toBe(false);
    expect(skipOptimiser('/images/a.webp')).toBe(false);
  });
});
