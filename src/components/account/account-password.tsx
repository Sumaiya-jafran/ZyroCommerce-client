'use client';

import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { codeOf, GENERIC_ERROR, messageFor } from '@/lib/auth/messages';
import { CUSTOMER_PASSWORD_MIN, PASSWORD_MAX, newPasswordProblem } from '@/lib/auth/password';

interface Security {
  hasPassword: boolean;
  google: boolean;
}

/**
 * Set or change the account password (A-111). A customer who only used Google (or an older
 * email link) sets a first password here without a current one.
 */
export function AccountPassword() {
  const [security, setSecurity] = useState<Security | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi.GET('/account/security').then(({ data }) => {
      if (cancelled) return;
      if (data) setSecurity(data);
      else setLoadError(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!security) return;
    const problem = newPasswordProblem(next);
    if (problem) {
      setError(problem);
      return;
    }
    if (next !== confirm) {
      setError('The two new passwords do not match.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/account/password', {
        body: security.hasPassword
          ? { currentPassword: current, newPassword: next }
          : { newPassword: next },
      });
      if (apiError) {
        setError(messageFor(codeOf(apiError)));
        return;
      }
      setSecurity({ ...security, hasPassword: true });
      setSaved(true);
      setOpen(false);
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch {
      setError(messageFor('NETWORK'));
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="password-heading" className="flex flex-col gap-3">
      <h2 id="password-heading" className="text-lg font-semibold">
        Password
      </h2>
      {loadError ? <FormMessage tone="error">{GENERIC_ERROR}</FormMessage> : null}
      {security === null ? null : (
        <p className="text-muted-foreground text-sm">
          {security.hasPassword
            ? 'You can log in with your email and password.'
            : 'You have no password yet. Set one to log in with your email as well.'}
          {security.google ? ' Your Google account is linked.' : ''}
        </p>
      )}
      {saved ? (
        <FormMessage tone="success">
          Password saved. Your other devices were signed out.
        </FormMessage>
      ) : null}
      {security !== null && !open ? (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => {
            setOpen(true);
            setSaved(false);
          }}
        >
          {security.hasPassword ? 'Change password' : 'Set a password'}
        </Button>
      ) : null}
      {security !== null && open ? (
        <form onSubmit={(e) => void onSubmit(e)} className="flex max-w-sm flex-col gap-4">
          {error ? <FormMessage tone="error">{error}</FormMessage> : null}
          {security.hasPassword ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="current-password">Current password</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={256}
                value={current}
                onChange={(e) => {
                  setCurrent(e.target.value);
                }}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor="account-new-password">New password</Label>
            <Input
              id="account-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={CUSTOMER_PASSWORD_MIN}
              maxLength={PASSWORD_MAX}
              aria-describedby="account-password-hint"
              value={next}
              onChange={(e) => {
                setNext(e.target.value);
              }}
            />
            <p id="account-password-hint" className="text-muted-foreground text-xs">
              At least {CUSTOMER_PASSWORD_MIN} characters.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="account-confirm-password">Repeat the new password</Label>
            <Input
              id="account-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              maxLength={PASSWORD_MAX}
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
              }}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save password'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
