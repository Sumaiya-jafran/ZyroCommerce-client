import { describe, expect, it } from 'vitest';

import { scrubEvent, sentryOptions } from '@/lib/error-tracking';

describe('error tracking', () => {
  it('strips shopper details before an event is sent', () => {
    const event = scrubEvent({
      type: undefined,
      message: 'Checkout failed for shopper@example.test, 01712-345678',
      user: { email: 'shopper@example.test' },
      request: {
        method: 'GET',
        url: 'https://shop.test/orders/AbCdEfGhIjKlMnOpQrStUvWx?phone=01712345678#x',
        headers: { cookie: 'zc_session=secret' },
      },
      transaction: '/orders/AbCdEfGhIjKlMnOpQrStUvWx',
      breadcrumbs: [{ message: 'typed 01712345678' }],
      extra: { phone: '01712345678' },
      exception: {
        values: [{ value: 'Bearer abc.def', stacktrace: { frames: [{ vars: { a: 1 } }] } }],
      },
    });
    expect(event.user).toBeUndefined();
    expect(event.breadcrumbs).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.request).toEqual({ method: 'GET', url: 'https://shop.test/orders/:token' });
    expect(event.transaction).toBe('/orders/:token');
    expect(event.message).toBe('Checkout failed for [REDACTED], [REDACTED]');
    expect(event.exception?.values?.[0]?.value).toBe('Bearer [REDACTED]');
    expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]?.vars).toBeUndefined();
  });

  it('sends errors only, with personal data collection off', () => {
    const options = sentryOptions();
    expect(options.tracesSampleRate).toBe(0);
    expect(options.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
    });
  });
});
