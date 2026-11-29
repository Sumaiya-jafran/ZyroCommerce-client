import { describe, expect, it } from 'vitest';

import { formatTaka } from '@/lib/money';

describe('formatTaka', () => {
  it.each([
    [0, '৳0'],
    [125000, '৳1,250'],
    [99, '৳0.99'],
    [150050, '৳1,500.50'],
    [-5000, '-৳50'],
  ])('formats %i paisa as %s', (paisa, expected) => {
    expect(formatTaka(paisa)).toBe(expected);
  });

  it('rejects fractional paisa', () => {
    expect(() => formatTaka(10.5)).toThrow(RangeError);
  });
});
