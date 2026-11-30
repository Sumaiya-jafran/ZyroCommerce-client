import { describe, expect, it } from 'vitest';

import { couponBody, couponSummary, emptyCouponForm } from '@/lib/admin/coupons';

const form = (overrides: Partial<ReturnType<typeof emptyCouponForm>> = {}) => ({
  ...emptyCouponForm(new Date('2026-11-30T00:00:00Z')),
  code: 'winter10',
  ...overrides,
});

describe('couponBody', () => {
  it('builds a percent coupon in capitals, with Bangladesh times and limits', () => {
    const built = couponBody(form({ maxDiscount: '300', endsAt: '2026-12-31T23:59' }));
    expect(built).toEqual({
      body: {
        code: 'WINTER10',
        description: null,
        type: 'PERCENT',
        percentOff: 10,
        maxDiscount: 30_000,
        amountOff: null,
        minOrder: 0,
        startsAt: '2026-11-30T00:00:00.000Z',
        endsAt: '2026-12-31T17:59:00.000Z',
        usageLimit: null,
        perCustomerLimit: 1,
      },
    });
  });

  it('explains problems', () => {
    expect(couponBody(form({ code: 'a b' }))).toHaveProperty('error');
    expect(couponBody(form({ percentOff: '95' }))).toHaveProperty('error');
    expect(couponBody(form({ type: 'FIXED', amountOff: '' }))).toHaveProperty('error');
    expect(couponBody(form({ type: 'FIXED', amountOff: '600', minOrder: '500' }))).toHaveProperty(
      'error',
    );
    expect(couponBody(form({ endsAt: '2026-11-29T10:00' }))).toHaveProperty('error');
  });

  it('allows no per-customer limit', () => {
    const built = couponBody(form({ perCustomerLimit: '' }));
    expect('body' in built && built.body.perCustomerLimit).toBeNull();
  });
});

describe('couponSummary', () => {
  it('describes the discount and minimum', () => {
    expect(
      couponSummary({
        type: 'FIXED',
        percentOff: null,
        amountOff: 20_000,
        maxDiscount: null,
        minOrder: 150_000,
      }),
    ).toBe('৳200 off on orders of ৳1,500 or more');
  });
});
