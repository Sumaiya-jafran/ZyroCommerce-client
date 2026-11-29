import { describe, expect, it } from 'vitest';

import {
  crestColours,
  estimateDeliveryFee,
  monogram,
  percentOff,
  stockSummary,
} from '@/lib/catalog/home';

const rule = (districtId: number | null, minOrderValue: number, fee: number) => ({
  id: crypto.randomUUID(),
  districtId,
  districtName: districtId === null ? null : 'Dhaka',
  minOrderValue,
  fee,
});

describe('homepage helpers', () => {
  const info = {
    rules: [rule(null, 0, 13_000), rule(1, 0, 8_000), rule(1, 300_000, 5_000)],
    freeDeliveryThreshold: 500_000,
  };

  it('estimates delivery like checkout: district rules first, highest reached tier, free above the threshold', () => {
    expect(estimateDeliveryFee(150_000, 1, info)).toBe(8_000);
    expect(estimateDeliveryFee(300_000, 1, info)).toBe(5_000);
    expect(estimateDeliveryFee(150_000, 47, info)).toBe(13_000);
    expect(estimateDeliveryFee(500_000, 47, info)).toBe(0);
    expect(
      estimateDeliveryFee(10, 47, { rules: [rule(null, 100, 1)], freeDeliveryThreshold: null }),
    ).toBeNull();
  });

  it('makes stable badges', () => {
    expect(monogram('Real Madrid')).toBe('RM');
    expect(monogram('Argentina')).toBe('ARG');
    expect(crestColours('Brazil')).toEqual(crestColours('Brazil'));
  });

  it('summarises stock and sale percent', () => {
    const size = (stock: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK') => ({
      size: 'M',
      variantId: null,
      stock,
    });
    expect(stockSummary({ inStock: false, sizes: [size('OUT_OF_STOCK')] }).short).toBe('Sold out');
    expect(
      stockSummary({
        inStock: true,
        sizes: [size('LOW_STOCK'), size('LOW_STOCK'), size('LOW_STOCK')],
      }).level,
    ).toBe('LOW_STOCK');
    expect(
      stockSummary({ inStock: true, sizes: [size('IN_STOCK'), size('IN_STOCK'), size('IN_STOCK')] })
        .level,
    ).toBe('IN_STOCK');
    expect(percentOff(120_000, 150_000)).toBe(20);
    expect(percentOff(150_000, 150_000)).toBe(0);
  });
});
