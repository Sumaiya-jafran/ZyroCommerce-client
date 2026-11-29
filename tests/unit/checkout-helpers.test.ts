import { describe, expect, it } from 'vitest';

import { phoneLooksValid } from '@/components/cart/checkout-form';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';

describe('phoneLooksValid', () => {
  it.each(['01712345678', '01712-345678', '+880 1712 345678', '8801712345678'])(
    'accepts %s',
    (p) => {
      expect(phoneLooksValid(p)).toBe(true);
    },
  );
  it.each(['0171234567', '01212345678', '02-9123456', ''])('rejects %s', (p) => {
    expect(phoneLooksValid(p)).toBe(false);
  });
});

describe('apiMessage', () => {
  it('shows the API message for business errors', () => {
    expect(apiMessage({ error: { code: 'OUT_OF_STOCK', message: 'This size is sold out' } })).toBe(
      'This size is sold out',
    );
  });
  it('hides server errors and odd shapes', () => {
    expect(apiMessage({ error: { code: 'INTERNAL', message: 'Something went wrong' } })).toBe(
      GENERIC_ERROR,
    );
    expect(apiMessage(undefined)).toBe(GENERIC_ERROR);
    expect(apiMessage({ error: { code: 'X', message: 42 } })).toBe(GENERIC_ERROR);
  });
  it('uses friendly text for rate limits', () => {
    expect(apiMessage({ error: { code: 'RATE_LIMITED', message: 'Too many' } })).toMatch(
      /Too many attempts/,
    );
  });
});
