import { describe, expect, it } from 'vitest';

import { parsePublicEnv } from '@/lib/env';

describe('parsePublicEnv', () => {
  it('defaults to the local API outside production', () => {
    expect(parsePublicEnv({ NEXT_PUBLIC_API_URL: undefined, NODE_ENV: 'development' })).toEqual({
      NEXT_PUBLIC_API_URL: 'http://localhost:4000',
    });
  });

  it('requires the API URL in production', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_URL: undefined, NODE_ENV: 'production' }),
    ).toThrow();
  });

  it('requires https in production', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_URL: 'http://api.shop.test', NODE_ENV: 'production' }),
    ).toThrow(/https/);
    expect(
      parsePublicEnv({ NEXT_PUBLIC_API_URL: 'https://api.shop.test', NODE_ENV: 'production' }),
    ).toEqual({ NEXT_PUBLIC_API_URL: 'https://api.shop.test' });
  });

  it('allows http://localhost in a production build for a local production build', () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_API_URL: 'http://localhost:4000', NODE_ENV: 'production' }),
    ).toEqual({ NEXT_PUBLIC_API_URL: 'http://localhost:4000' });
  });

  it('rejects non-http URLs', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_API_URL: 'javascript:alert(1)', NODE_ENV: 'development' }),
    ).toThrow();
  });
});
