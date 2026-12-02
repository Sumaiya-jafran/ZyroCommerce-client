import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const search = { value: new URLSearchParams() };
const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useSearchParams: () => search.value,
  useRouter: () => ({ replace }),
}));

const post = vi.fn();
vi.mock('@/lib/api/browser', () => ({
  browserApi: { POST: (...args: unknown[]) => post(...args) as unknown },
  apiUrl: (path: string) => `http://api.test${path}`,
}));

const reload = vi.fn();
vi.mock('@/lib/auth/use-customer-session', () => ({ useCustomerSession: () => ({ reload }) }));

const { LoginForm, SignupForm } = await import('@/components/auth/login-form');
const { CustomerForgotPasswordForm } = await import('@/components/auth/password-reset-forms');

beforeEach(() => {
  post.mockReset();
  replace.mockReset();
  reload.mockReset();
  search.value = new URLSearchParams();
});

function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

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

  it('logs in with email and password and goes back to returnTo', async () => {
    search.value = new URLSearchParams({ returnTo: '/account/orders' });
    post.mockResolvedValue({ data: { user: {} }, error: undefined });
    render(<LoginForm />);
    fill('Email address', ' rahim@example.test ');
    fill('Password', 'my secret 1');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/account/orders');
    });
    expect(reload).toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith('/auth/login', {
      body: { email: 'rahim@example.test', password: 'my secret 1' },
    });
  });

  it('checks the fields before calling the API', () => {
    render(<LoginForm />);
    fill('Email address', 'rahim@');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows a wrong password and a rate limit', async () => {
    post.mockResolvedValueOnce({ error: { error: { code: 'INVALID_CREDENTIALS' } } });
    render(<LoginForm />);
    fill('Email address', 'rahim@example.test');
    fill('Password', 'wrong one');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    });
    post.mockResolvedValueOnce({ error: { error: { code: 'RATE_LIMITED' } } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts');
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows and hides the password', () => {
    render(<LoginForm />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
  });

  it('carries the typed email to Forgot password', () => {
    render(<LoginForm />);
    fill('Email address', 'rahim@example.test');
    expect(screen.getAllByRole('link', { name: /Forgot password/ })[0]).toHaveAttribute(
      'href',
      '/forgot-password?email=rahim%40example.test',
    );
  });
});

describe('SignupForm', () => {
  it('needs a name, an 8-character password and the terms', async () => {
    post.mockResolvedValue({ data: { user: {} }, error: undefined });
    render(<SignupForm />);
    expect(screen.getByRole('link', { name: 'Sign up with Google' })).toBeInTheDocument();
    fill('Email address', 'rahim@example.test');
    fill('Password', 'short');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();
    expect(screen.getByText('Please accept the terms to continue.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    fill(/^Your name/, ' Rahim ');
    fill('Password', 'long enough');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/account');
    });
    expect(post).toHaveBeenCalledWith('/auth/register', {
      body: { name: 'Rahim', email: 'rahim@example.test', password: 'long enough' },
    });
  });

  it('points a taken email to log in or a new password', async () => {
    post.mockResolvedValue({ error: { error: { code: 'EMAIL_TAKEN' } } });
    render(<SignupForm />);
    fill('Your name', 'Rahim');
    fill('Email address', 'rahim@example.test');
    fill('Password', 'long enough');
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('already exists');
    });
    expect(screen.getByRole('link', { name: 'set a new password' })).toHaveAttribute(
      'href',
      '/forgot-password?email=rahim%40example.test',
    );
  });
});

describe('CustomerForgotPasswordForm', () => {
  it('prefills the email and confirms without saying whether it exists', async () => {
    search.value = new URLSearchParams({ email: 'rahim@example.test' });
    post.mockResolvedValue({ data: { status: 'accepted' }, error: undefined });
    render(<CustomerForgotPasswordForm />);
    expect(screen.getByLabelText('Email address')).toHaveValue('rahim@example.test');
    fireEvent.click(screen.getByRole('button', { name: 'Email me a reset link' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('If rahim@example.test has an account');
    });
    expect(post).toHaveBeenCalledWith('/auth/password/forgot', {
      body: { email: 'rahim@example.test' },
    });
  });
});
