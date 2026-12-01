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

vi.mock('@/components/home/toast', () => ({ useToast: () => vi.fn() }));

const { LoginForm, SignupForm, maskEmail } = await import('@/components/auth/login-form');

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
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'rahim@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a login link' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Check your inbox');
    });
    expect(screen.getByRole('status')).toHaveTextContent('r••••@example.test');
    expect(screen.getByRole('button', { name: /Resend in \d+s/ })).toBeDisabled();
    expect(post).toHaveBeenCalledWith('/auth/email/start', {
      body: { email: 'rahim@example.test', returnTo: '/account' },
    });
  });

  it('checks the email before calling the API', () => {
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'rahim@' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a login link' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
    expect(post).not.toHaveBeenCalled();
  });

  it('explains a rate limit', async () => {
    post.mockResolvedValue({ data: undefined, error: { error: { code: 'RATE_LIMITED' } } });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'rahim@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me a login link' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts');
    });
  });
});

describe('SignupForm', () => {
  it('asks for the terms before sending a sign-up link', async () => {
    post.mockResolvedValue({ data: { status: 'accepted' }, error: undefined });
    render(<SignupForm />);
    expect(screen.getByRole('link', { name: 'Sign up with Google' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/name/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'rahim@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please accept the terms');
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('We sent a sign-up link');
    });
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('rahim@example.com')).toBe('r••••@example.com');
    expect(maskEmail('a@b.co')).toBe('a@b.co');
    expect(maskEmail('averyveryverylongname@x.io')).toBe('a••••••@x.io');
  });
});
