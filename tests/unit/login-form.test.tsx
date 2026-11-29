import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const search = { value: new URLSearchParams() };
vi.mock('next/navigation', () => ({
  useSearchParams: () => search.value,
  useRouter: () => ({ replace: vi.fn() }),
}));

const post = vi.fn();
vi.mock('@/lib/api/browser', () => ({
  browserApi: { POST: (...args: unknown[]) => post(...args) as unknown },
  apiUrl: (path: string) => `http://api.test${path}`,
}));

const { LoginForm } = await import('@/components/auth/login-form');

beforeEach(() => {
  post.mockReset();
  search.value = new URLSearchParams();
});

describe('LoginForm', () => {
  it('links Google sign-in to the API with a safe returnTo', () => {
    search.value = new URLSearchParams({ returnTo: '//evil.example' });
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: 'Continue with Google' })).toHaveAttribute(
      'href',
      'http://api.test/auth/google/start?returnTo=%2Faccount',
    );
  });

  it('shows the message for a Google error passed back in the URL', () => {
    search.value = new URLSearchParams({ error: 'google_cancelled' });
    render(<LoginForm />);
    expect(screen.getByRole('alert')).toHaveTextContent('Google sign-in was cancelled.');
  });

  it('requests a link and tells the shopper to check their inbox', async () => {
    post.mockResolvedValue({ data: { status: 'accepted' }, error: undefined });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rahim@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Check your inbox at rahim@example.test',
      );
    });
    expect(post).toHaveBeenCalledWith('/auth/email/start', {
      body: { email: 'rahim@example.test', returnTo: '/account' },
    });
  });

  it('explains a rate limit', async () => {
    post.mockResolvedValue({ data: undefined, error: { error: { code: 'RATE_LIMITED' } } });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'rahim@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts');
    });
  });
});
