import { describe, expect, it, vi } from 'vitest';

import { createApiClient } from '@/lib/api/client';

describe('createApiClient', () => {
  it('calls the typed health route with cookies included', async () => {
    const fetchMock = vi.fn((request: Request) => {
      void request;
      return Promise.resolve(
        new Response(
          JSON.stringify({ status: 'ok', service: 'zyrocommerce-api', version: '1.0.0' }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      );
    });
    const api = createApiClient('http://api.test', fetchMock as unknown as typeof fetch);

    const { data, error } = await api.GET('/health');

    expect(error).toBeUndefined();
    expect(data?.status).toBe('ok');
    const request = fetchMock.mock.calls[0]?.[0];
    expect(request?.url).toBe('http://api.test/health');
    expect(request?.credentials).toBe('include');
  });
});
