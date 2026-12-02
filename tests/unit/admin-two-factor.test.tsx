import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const POST = vi.fn();
const replace = vi.fn();
vi.mock('@/lib/api/browser', () => ({
  browserApi: { POST: (...a: unknown[]) => POST(...a) as unknown },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

const { AdminLoginForm } = await import('@/components/admin/admin-login-form');
const { groupSecret } = await import('@/components/admin/two-factor-settings');

beforeEach(() => {
  POST.mockReset();
  replace.mockReset();
});

function signIn() {
  render(<AdminLoginForm />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'owner@shop.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long passphrase' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('AdminLoginForm', () => {
  it('sends an admin who still has to set up two-step sign-in to Security', async () => {
    POST.mockResolvedValue({ data: { status: 'ok', twoFactorSetupRequired: true } });
    signIn();
    await vi.waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/admin/security');
    });
  });

  it('asks for the app code after the password', async () => {
    POST.mockResolvedValueOnce({
      data: { status: 'two_factor_required', challenge: 'c'.repeat(43) },
    });
    signIn();
    const input = await screen.findByLabelText('Code from your authenticator app');
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    POST.mockResolvedValueOnce({
      error: { error: { code: 'TWO_FACTOR_CODE_INVALID', message: 'x' } },
    });
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/That code is not right/)).toBeInTheDocument();

    POST.mockResolvedValueOnce({ data: { status: 'ok' } });
    fireEvent.change(input, { target: { value: ' 654321 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await vi.waitFor(() => {
      expect(replace).toHaveBeenCalledWith('/admin');
    });
    expect(POST).toHaveBeenLastCalledWith('/admin/auth/login/two-factor', {
      body: { challenge: 'c'.repeat(43), code: '654321' },
    });
  });

  it('starts again when the sign-in step has expired', async () => {
    POST.mockResolvedValueOnce({
      data: { status: 'two_factor_required', challenge: 'c'.repeat(43) },
    });
    signIn();
    const input = await screen.findByLabelText('Code from your authenticator app');
    POST.mockResolvedValueOnce({
      error: { error: { code: 'TWO_FACTOR_CHALLENGE_INVALID', message: 'x' } },
    });
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByText(/This sign-in has expired/)).toBeInTheDocument();
  });
});

describe('groupSecret', () => {
  it('splits the key into groups of four for typing', () => {
    expect(groupSecret('ABCDEFGHIJKLMN')).toBe('ABCD EFGH IJKL MN');
  });
});
