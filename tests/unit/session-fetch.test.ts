import { describe, expect, it } from 'vitest';

import { createSessionFetch } from '@/lib/api/session-fetch';

const BASE = 'http://api.test';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const expired = () =>
  json(401, { error: { code: 'ACCESS_TOKEN_EXPIRED', message: 'x', requestId: 'r' } });

/** A fake API: records each request and answers from a queue per "METHOD path". */
function fakeApi(routes: Record<string, (() => Response)[]>) {
  const calls: { method: string; path: string; csrf: string | null; body: string }[] = [];
  const fetchImpl = async (request: Request) => {
    const path = new URL(request.url).pathname;
    calls.push({
      method: request.method,
      path,
      csrf: request.headers.get('x-csrf-token'),
      body: request.body ? await request.text() : '',
    });
    if (path === '/auth/csrf') return json(200, { csrfToken: `csrf-${String(calls.length)}` });
    const queue = routes[`${request.method} ${path}`];
    const next = queue?.shift();
    if (!next) throw new Error(`Unexpected ${request.method} ${path}`);
    return next();
  };
  return { calls, fetch: createSessionFetch(BASE, fetchImpl) };
}

describe('session fetch', () => {
  it('adds the CSRF header to state-changing requests only, fetching the token once', async () => {
    const api = fakeApi({
      'GET /auth/session': [() => json(200, { user: null })],
      'POST /auth/logout': [() => json(200, { status: 'ok' }), () => json(200, { status: 'ok' })],
    });
    await api.fetch(new Request(`${BASE}/auth/session`));
    await api.fetch(new Request(`${BASE}/auth/logout`, { method: 'POST' }));
    await api.fetch(new Request(`${BASE}/auth/logout`, { method: 'POST' }));
    expect(api.calls.map((c) => `${c.method} ${c.path} ${c.csrf ?? '-'}`)).toEqual([
      'GET /auth/session -',
      'GET /auth/csrf -',
      'POST /auth/logout csrf-2',
      'POST /auth/logout csrf-2',
    ]);
  });

  it('refreshes once on ACCESS_TOKEN_EXPIRED and retries the request with its body', async () => {
    const api = fakeApi({
      'POST /account/sessions/revoke-others': [expired, () => json(200, { revoked: 1 })],
      'POST /auth/refresh': [() => json(200, { status: 'ok' })],
    });
    const res = await api.fetch(
      new Request(`${BASE}/account/sessions/revoke-others`, { method: 'POST', body: '{"a":1}' }),
    );
    expect(res.status).toBe(200);
    const posts = api.calls.filter((c) => c.path === '/account/sessions/revoke-others');
    expect(posts.map((c) => c.body)).toEqual(['{"a":1}', '{"a":1}']);
    expect(api.calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('uses the admin refresh route for admin requests', async () => {
    const api = fakeApi({
      'GET /admin/auth/me': [expired, () => json(200, { user: {} })],
      'POST /admin/auth/refresh': [() => json(200, { status: 'ok' })],
    });
    expect((await api.fetch(new Request(`${BASE}/admin/auth/me`))).status).toBe(200);
  });

  it('shares one refresh between parallel requests', async () => {
    const api = fakeApi({
      'GET /account/sessions': [expired, expired, () => json(200, {}), () => json(200, {})],
      'POST /auth/refresh': [() => json(200, { status: 'ok' })],
    });
    await Promise.all([
      api.fetch(new Request(`${BASE}/account/sessions`)),
      api.fetch(new Request(`${BASE}/account/sessions`)),
    ]);
    expect(api.calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('returns the original 401 when the refresh fails, without looping', async () => {
    const api = fakeApi({
      'GET /account/sessions': [expired],
      'POST /auth/refresh': [() => json(401, { error: { code: 'SESSION_INVALID' } })],
    });
    const res = await api.fetch(new Request(`${BASE}/account/sessions`));
    expect(res.status).toBe(401);
    expect(api.calls.filter((c) => c.path === '/account/sessions')).toHaveLength(1);
  });

  it('retries the refresh once when another tab refreshed first', async () => {
    const api = fakeApi({
      'GET /auth/session': [expired, () => json(200, { user: null })],
      'POST /auth/refresh': [
        () => json(409, { error: { code: 'REFRESH_CONFLICT' } }),
        () => json(200, { status: 'ok' }),
      ],
    });
    expect((await api.fetch(new Request(`${BASE}/auth/session`))).status).toBe(200);
  });

  it('fetches a new CSRF token and retries once on CSRF_FAILED', async () => {
    const api = fakeApi({
      'POST /auth/logout': [
        () => json(403, { error: { code: 'CSRF_FAILED' } }),
        () => json(200, { status: 'ok' }),
      ],
    });
    const res = await api.fetch(new Request(`${BASE}/auth/logout`, { method: 'POST' }));
    expect(res.status).toBe(200);
    expect(api.calls.filter((c) => c.path === '/auth/csrf')).toHaveLength(2);
  });

  it('passes other errors straight through', async () => {
    const api = fakeApi({
      'GET /admin/auth/me': [() => json(403, { error: { code: 'FORBIDDEN' } })],
    });
    expect((await api.fetch(new Request(`${BASE}/admin/auth/me`))).status).toBe(403);
    expect(api.calls).toHaveLength(1);
  });
});
