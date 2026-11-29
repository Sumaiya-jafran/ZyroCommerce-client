'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { takeFragmentParams, TOKEN_PATTERN } from '@/lib/auth/fragment';
import { codeOf, messageFor } from '@/lib/auth/messages';

export const PASSWORD_MIN_LENGTH = 12;

export function ResetPasswordForm() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const value = takeFragmentParams().get('token') ?? '';
    // Reading the fragment is only possible in the browser, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(TOKEN_PATTERN.test(value) ? value : null);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Use at least ${String(PASSWORD_MIN_LENGTH)} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/admin/auth/password/reset', {
        body: { token, password },
      });
      if (apiError) setError(messageFor(codeOf(apiError)));
      else setDone(true);
    } catch {
      setError(messageFor('NETWORK'));
    } finally {
      setPending(false);
    }
  }

  if (token === undefined) return null;
  if (token === null) {
    return (
      <>
        <FormMessage tone="error">{messageFor('RESET_LINK_INVALID')}</FormMessage>
        <Link href="/admin/forgot-password" className="text-sm underline-offset-4 hover:underline">
          Ask for a new link
        </Link>
      </>
    );
  }
  if (done) {
    return (
      <>
        <FormMessage tone="success">
          Your password is changed. You were signed out on every device.
        </FormMessage>
        <Button asChild size="lg">
          <Link href="/admin/login">Sign in</Link>
        </Button>
      </>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={128}
          aria-describedby="password-hint"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
        <p id="password-hint" className="text-muted-foreground text-xs">
          At least {PASSWORD_MIN_LENGTH} characters. A short sentence works well.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm-password">Repeat the new password</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={128}
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
          }}
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Saving…' : 'Set new password'}
      </Button>
    </form>
  );
}
