import { describe, expect, it } from 'vitest';

import { describeDevice } from '@/lib/auth/device';
import { takeFragmentParams } from '@/lib/auth/fragment';
import { codeOf, GENERIC_ERROR, messageFor } from '@/lib/auth/messages';
import { safeReturnTo } from '@/lib/auth/return-to';

describe('safeReturnTo', () => {
  it.each([
    ['/account/orders', '/account/orders'],
    [null, '/account'],
    ['https://evil.example', '/account'],
    ['//evil.example', '/account'],
    ['/\\evil.example', '/account'],
    ['/a\nb', '/account'],
  ])('%s -> %s', (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });
});

describe('messages', () => {
  it('maps known codes and falls back to a generic message', () => {
    expect(messageFor('INVALID_CREDENTIALS')).toBe('Email or password is incorrect.');
    expect(messageFor('SOMETHING_NEW')).toBe(GENERIC_ERROR);
    expect(messageFor(null)).toBeNull();
    expect(codeOf({ error: { code: 'RATE_LIMITED' } })).toBe('RATE_LIMITED');
    expect(codeOf('nope')).toBeUndefined();
  });
});

describe('describeDevice', () => {
  it.each([
    [
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
      'Chrome on Android',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari on iOS',
    ],
    [null, 'Unknown device'],
  ])('%s', (ua, expected) => {
    expect(describeDevice(ua)).toBe(expected);
  });
});

describe('takeFragmentParams', () => {
  it('reads the fragment and removes it from the address bar', () => {
    window.history.replaceState(null, '', '/auth/verify#token=abc&returnTo=%2Faccount');
    const params = takeFragmentParams();
    expect(params.get('token')).toBe('abc');
    expect(params.get('returnTo')).toBe('/account');
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/auth/verify');
  });
});
